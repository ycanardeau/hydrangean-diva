import { type ILogger, LogLevel } from '@/controllers/Logger';
import type { PlayerOptions } from '@/controllers/PlayerController';
import { PlayerControllerImpl } from '@/controllers/PlayerControllerImpl';

declare global {
	interface Window {
		YT?: typeof YT;
		onYouTubeIframeAPIReady?: () => void;
	}
}

enum PlayerState {
	UNSTARTED = -1,
	ENDED = 0,
	PLAYING = 1,
	PAUSED = 2,
	BUFFERING = 3,
	CUED = 5,
}

// The player is given this long to show any sign of life after `play`.
export const startTimeout = 10_000;

// Once it is buffering it may just be slow, or be showing an ad, so be patient.
export const bufferingTimeout = 45_000;

// The video URLs that YouTube hands out expire 6 hours after a video is loaded,
// and once they are refused, the player keeps buffering without an error.
// Leaves an hour to spare.
export const staleTimeout = 5 * 60 * 60_000;

// Playback has to survive this long before earlier failures are forgotten.
export const stableTimeout = 10_000;

// Errors about the video or the page itself, which a new player cannot fix.
// 101 and 150 are documented as "embedding is not allowed", but YouTube also
// reports 150 when it asks to sign in or to try again later, so they are not
// included here.
// https://developers.google.com/youtube/iframe_api_reference#onError
const permanentErrors: readonly unknown[] = [2, 100, 153];

// What a replacement player needs to carry on from where the old one stopped.
export interface YouTubeResumeState {
	id: string;
	seconds: number;
	// - `load`: treat it as a newly loaded video and report `onLoaded`.
	// - `play`: start playing.
	// - `pause`: stay paused.
	mode: 'load' | 'play' | 'pause';
	settings:
		{ volume: number; muted: boolean; playbackRate: number } | undefined;
}

export interface YouTubeRecovery {
	resumeState: YouTubeResumeState | undefined;
	// The video was loaded too long ago, so the player should be replaced.
	onStale(state: YouTubeResumeState): void;
	// The player failed to play. Returns whether it is going to be replaced.
	onFailure(state: YouTubeResumeState): boolean;
	// The player has been playing without a problem for a while.
	onStable(): void;
}

// https://github.com/VocaDB/vocadb/blob/076dac9f0808aba5da7332209fdfd2ff4e12c235/VocaDbWeb/Scripts/ViewModels/PVs/PVPlayerYoutube.ts.
export class YouTubePlayerController extends PlayerControllerImpl<YT.Player> {
	private previousTime?: number;

	private timeUpdateIntervalId?: number;

	private watchdogTimeoutId?: number;

	private ready = false;

	private videoId = '';

	private cued = false;

	private position = 0;

	private playing = false;

	private playingSince?: number;

	private loadedAt = Date.now();

	private failed = false;

	private pendingResumeState?: YouTubeResumeState;

	private resolveAttach?: () => void;

	constructor(
		logger: ILogger,
		player: YT.Player,
		options: PlayerOptions | undefined,
		private readonly recovery?: YouTubeRecovery,
	) {
		super(logger, player, options);

		this.pendingResumeState = recovery?.resumeState;
	}

	private clearTimeUpdateInterval(): void {
		this.logger.log(
			LogLevel.Debug,
			'clearTimeUpdateInterval',
			this.timeUpdateIntervalId,
		);

		window.clearInterval(this.timeUpdateIntervalId);

		this.timeUpdateIntervalId = undefined;
	}

	private invokeTimeUpdate(player: YT.Player): void {
		const currentTime = player.getCurrentTime();
		this.position = currentTime;
		if (currentTime === this.previousTime) return;

		const duration = player.getDuration();
		this.options?.onTimeUpdate?.({
			duration: duration,
			percent: currentTime / duration,
			seconds: currentTime,
		});

		this.previousTime = currentTime;
	}

	private checkStable(): void {
		if (
			this.playingSince !== undefined &&
			Date.now() - this.playingSince >= stableTimeout
		) {
			this.playingSince = undefined;
			this.recovery?.onStable();
		}
	}

	private setTimeUpdateInterval(): void {
		this.logger.log(LogLevel.Debug, 'setTimeUpdateInterval');

		this.clearTimeUpdateInterval();

		this.timeUpdateIntervalId = window.setInterval(() => {
			this.invokeTimeUpdate(this.player);
			this.checkStable();
		}, 250);

		this.logger.log(
			LogLevel.Debug,
			'timeUpdateIntervalId',
			this.timeUpdateIntervalId,
		);

		this.invokeTimeUpdate(this.player);
	}

	private clearWatchdog(): void {
		window.clearTimeout(this.watchdogTimeoutId);

		this.watchdogTimeoutId = undefined;
	}

	private getSettings(): YouTubeResumeState['settings'] {
		// The API adds these methods only once the player is ready.
		if (!this.ready) {
			return this.pendingResumeState?.settings;
		}

		return {
			volume: this.player.getVolume(),
			muted: this.player.isMuted(),
			playbackRate: this.player.getPlaybackRate(),
		};
	}

	createResumeState(
		mode: YouTubeResumeState['mode'] = this.playing ? 'play' : 'pause',
	): YouTubeResumeState {
		return {
			id: this.videoId,
			seconds: this.position,
			mode: mode,
			settings: this.getSettings(),
		};
	}

	private handleFailure(): void {
		this.clearWatchdog();

		if (this.recovery === undefined || this.failed) {
			return;
		}

		this.logger.log(LogLevel.Warning, 'YouTube player failed to play');

		this.failed = true;
		this.playingSince = undefined;

		// If the video failed while loading, then `onLoaded` is still due.
		const mode =
			this.pendingResumeState?.mode ?? (this.cued ? 'play' : 'load');

		if (!this.recovery.onFailure(this.createResumeState(mode))) {
			// Even if the player never became ready, let `play` and `loadVideo`
			// reach this controller, so that they can replace the player.
			this.resolveAttach?.();
			this.options?.onPlaybackFailed?.();
		}
	}

	private setWatchdog(timeout: number): void {
		this.clearWatchdog();

		if (this.recovery === undefined) {
			return;
		}

		this.watchdogTimeoutId = window.setTimeout(() => {
			// A new player would not help until the network is back.
			if (!navigator.onLine) {
				this.setWatchdog(timeout);
				return;
			}

			this.handleFailure();
		}, timeout);
	}

	private isStale(): boolean {
		return (
			this.failed ||
			// Never interrupts a video that is playing.
			(!this.playing && Date.now() - this.loadedAt >= staleTimeout)
		);
	}

	async play(): Promise<void> {
		if (this.recovery !== undefined && this.isStale()) {
			this.logger.log(LogLevel.Debug, 'YouTube player is stale');

			this.recovery.onStale(this.createResumeState('play'));
			return;
		}

		this.setWatchdog(startTimeout);
		this.player.playVideo();
	}

	private restoreSettings(settings: YouTubeResumeState['settings']): void {
		if (settings === undefined) {
			return;
		}

		this.player.setVolume(settings.volume);
		this.player.setPlaybackRate(settings.playbackRate);

		if (settings.muted) {
			this.player.mute();
		} else {
			this.player.unMute();
		}
	}

	private handleCued(): void {
		const resumeState = this.pendingResumeState;
		this.pendingResumeState = undefined;

		this.cued = true;
		this.restoreSettings(resumeState?.settings);

		switch (resumeState?.mode) {
			case 'play':
				void this.play();
				break;

			case 'pause':
				this.clearWatchdog();
				break;

			default:
				this.options?.onLoaded?.({ id: this.videoId });
				break;
		}
	}

	private handlePlaying(): void {
		this.clearWatchdog();

		this.playing = true;
		this.playingSince ??= Date.now();
		this.failed = false;

		this.options?.onPlay?.();
		this.setTimeUpdateInterval();
	}

	private handleStopped(): void {
		this.clearWatchdog();
		this.clearTimeUpdateInterval();

		this.playing = false;
		this.playingSince = undefined;
	}

	private handleStateChange(state: number): void {
		this.logger.log(LogLevel.Debug, `state changed: ${PlayerState[state]}`);

		switch (state) {
			case YT.PlayerState.CUED:
				this.handleCued();
				break;

			case YT.PlayerState.PLAYING:
				this.handlePlaying();
				break;

			case YT.PlayerState.BUFFERING:
				this.setWatchdog(bufferingTimeout);
				break;

			case YT.PlayerState.PAUSED:
				this.options?.onPause?.();
				this.handleStopped();
				break;

			case YT.PlayerState.ENDED:
				this.position = 0;
				this.options?.onEnded?.();
				this.handleStopped();
				break;
		}
	}

	private handleError(error: unknown): void {
		this.options?.onError?.(error);

		if (permanentErrors.includes(error)) {
			this.clearWatchdog();
			this.options?.onPlaybackFailed?.();
		} else {
			this.handleFailure();
		}
	}

	private cueVideo(id: string, seconds: number): void {
		this.previousTime = undefined;
		this.videoId = id;
		this.cued = false;
		this.position = seconds;
		this.loadedAt = Date.now();

		if (seconds > 0) {
			this.player.cueVideoById(id, seconds);
		} else {
			this.player.cueVideoById(id);
		}
	}

	attach(id: string): Promise<void> {
		const resumeState = this.pendingResumeState;

		this.videoId = resumeState?.id ?? id;
		this.position = resumeState?.seconds ?? 0;

		if (resumeState?.mode === 'play') {
			// The replacement might not even become ready.
			this.setWatchdog(startTimeout);
		}

		return new Promise((resolve, _reject /* TODO: reject */) => {
			this.resolveAttach = resolve;

			this.player.addEventListener('onReady', () => {
				this.ready = true;

				this.player.addEventListener('onError', (event) =>
					this.handleError(event.data),
				);
				// The browser wants a click on the player, so it isn't broken.
				this.player.addEventListener('onAutoplayBlocked', () =>
					this.clearWatchdog(),
				);
				this.player.addEventListener('onStateChange', (event) =>
					this.handleStateChange(event.data),
				);

				this.cueVideo(this.videoId, this.position);
				resolve();
			});
		});
	}

	async detach(): Promise<void> {
		this.clearWatchdog();
		this.clearTimeUpdateInterval();
	}

	async loadVideo(id: string): Promise<void> {
		this.clearWatchdog();

		if (this.recovery !== undefined && this.isStale()) {
			this.recovery.onStale({
				id: id,
				seconds: 0,
				mode: 'load',
				settings: this.getSettings(),
			});
			return;
		}

		this.pendingResumeState = undefined;
		this.cueVideo(id, 0);
	}

	async pause(): Promise<void> {
		this.clearWatchdog();
		this.player.pauseVideo();
	}

	async setCurrentTime(seconds: number): Promise<void> {
		this.player.seekTo(seconds);

		this.invokeTimeUpdate(this.player);

		// The player might not have caught up with the seek yet.
		this.position = seconds;
	}

	async setVolume(volume: number): Promise<void> {
		this.player.setVolume(volume * 100);
	}

	async setMuted(muted: boolean): Promise<void> {
		if (muted) {
			this.player.mute();
		} else {
			this.player.unMute();
		}
	}

	async setPlaybackRate(playbackRate: number): Promise<void> {
		this.player.setPlaybackRate(playbackRate);
	}

	async getDuration(): Promise<number> {
		return this.player.getDuration();
	}

	async getCurrentTime(): Promise<number> {
		return this.player.getCurrentTime();
	}

	async getVolume(): Promise<number> {
		return this.player.getVolume() / 100;
	}

	async getMuted(): Promise<boolean> {
		return this.player.isMuted();
	}

	async getPlaybackRate(): Promise<number> {
		return this.player.getPlaybackRate();
	}
}
