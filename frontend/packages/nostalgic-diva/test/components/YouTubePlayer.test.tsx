import type { YouTubeHost } from '@/components/PlayerContainer';
import YouTubePlayer from '@/components/YouTubePlayer';
import type {
	IPlayerController,
	PlayerOptions,
} from '@/controllers/PlayerController';
import {
	bufferingTimeout,
	stableTimeout,
	staleTimeout,
	startTimeout,
} from '@/controllers/YouTubePlayerController';
import { type ReactElement, StrictMode, act } from 'react';
import {
	type Mock,
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest';

import { type RenderResult, render } from '../render';
import { createTestLogger } from '../testLogger';

vi.mock('@/controllers/ensureScriptLoaded', () => ({
	ensureScriptLoaded: vi.fn(async () => false),
}));

const PlayerState = {
	UNSTARTED: -1,
	ENDED: 0,
	PLAYING: 1,
	PAUSED: 2,
	BUFFERING: 3,
	CUED: 5,
};

const nocookie = 'https://www.youtube-nocookie.com';
const cookie = 'https://www.youtube.com';

class FakePlayer {
	static instances: FakePlayer[] = [];

	listeners = new Map<string, ((event: any) => void)[]>();
	currentTime = 0;
	volume = 100;
	muted = false;
	playbackRate = 1;

	constructor(
		readonly element: HTMLElement,
		readonly playerOptions: { host: string },
	) {
		FakePlayer.instances.push(this);
	}

	addEventListener(event: string, handler: (e: any) => void): void {
		this.listeners.set(event, [
			...(this.listeners.get(event) ?? []),
			handler,
		]);
	}
	cueVideoById = vi.fn();
	playVideo = vi.fn();
	pauseVideo = vi.fn();
	destroy = vi.fn();
	seekTo = vi.fn();
	setVolume = vi.fn((value: number) => (this.volume = value));
	getVolume = (): number => this.volume;
	mute = vi.fn(() => (this.muted = true));
	unMute = vi.fn(() => (this.muted = false));
	isMuted = (): boolean => this.muted;
	setPlaybackRate = vi.fn((value: number) => (this.playbackRate = value));
	getPlaybackRate = (): number => this.playbackRate;
	getCurrentTime = (): number => this.currentTime;
	getDuration = (): number => 200;

	async emit(event: string, data?: unknown): Promise<void> {
		await act(async () => {
			for (const handler of this.listeners.get(event) ?? []) {
				handler({ target: this, data });
			}
		});
	}
	state(state: keyof typeof PlayerState): Promise<void> {
		return this.emit('onStateChange', PlayerState[state]);
	}
}

const logger = createTestLogger();
let options: { [K in keyof Required<PlayerOptions>]: Mock };
let controller: IPlayerController;
let result: RenderResult;

const handleControllerChange = (value: IPlayerController): void => {
	controller = value;
};

function App({
	videoId = 'video000001',
	host,
}: {
	videoId?: string;
	host?: YouTubeHost;
}): ReactElement {
	return (
		<YouTubePlayer
			logger={logger}
			type="YouTube"
			videoId={videoId}
			options={options}
			onControllerChange={handleControllerChange}
			youTubeHost={host}
		/>
	);
}

const hosts = (): string[] =>
	FakePlayer.instances.map((player) => player.playerOptions.host);
const latest = (): FakePlayer => FakePlayer.instances.at(-1)!;

async function advance(ms: number): Promise<void> {
	await act(async () => {
		await vi.advanceTimersByTimeAsync(ms);
	});
}

// Makes the latest player ready, with its video cued.
async function cue(): Promise<FakePlayer> {
	const player = latest();
	await player.emit('onReady');
	await player.state('CUED');
	return player;
}

async function play(): Promise<void> {
	await act(async () => controller.play());
}

async function start(host?: YouTubeHost): Promise<FakePlayer> {
	result = await render(<App host={host} />);
	return await cue();
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('YT', { PlayerState, Player: FakePlayer });
	FakePlayer.instances = [];
	options = {
		onError: vi.fn(),
		onLoaded: vi.fn(),
		onPlay: vi.fn(),
		onPause: vi.fn(),
		onEnded: vi.fn(),
		onTimeUpdate: vi.fn(),
		onPlaybackFailed: vi.fn(),
	};
});

afterEach(async () => {
	await result.unmount();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe('host', () => {
	it('should use the privacy-enhanced host by default', async () => {
		await start();

		expect(hosts()).toEqual([nocookie]);
	});

	it('should use the given host', async () => {
		await start(cookie);

		expect(hosts()).toEqual([cookie]);
	});

	it('should carry on playing when the host changes', async () => {
		const player = await start();
		await play();
		player.currentTime = 42;
		await player.state('PLAYING');

		await result.rerender(<App host={cookie} />);
		expect(hosts()).toEqual([nocookie, cookie]);
		expect(player.destroy).toHaveBeenCalledTimes(1);

		const next = await cue();
		expect(next.cueVideoById).toHaveBeenCalledWith('video000001', 42);
		expect(next.playVideo).toHaveBeenCalledTimes(1);
	});

	it('should stay paused when the host changes while paused', async () => {
		await start();

		await result.rerender(<App host={cookie} />);
		const next = await cue();

		expect(next.playVideo).not.toHaveBeenCalled();
		expect(options.onLoaded).toHaveBeenCalledTimes(1);
	});
});

describe('StrictMode', () => {
	it('should create only one player at a time', async () => {
		result = await render(
			<StrictMode>
				<App />
			</StrictMode>,
		);
		await cue();
		expect(FakePlayer.instances).toHaveLength(1);

		await play();
		await advance(startTimeout);
		expect(FakePlayer.instances).toHaveLength(2);

		await cue();
		expect(latest().playVideo).toHaveBeenCalledTimes(1);
	});
});

describe('failure', () => {
	it('should replace the player, then fall back, then give up', async () => {
		await start();
		await play();
		await advance(startTimeout);
		expect(hosts()).toEqual([nocookie, nocookie]);

		await cue();
		expect(latest().playVideo).toHaveBeenCalledTimes(1);
		await advance(startTimeout);
		expect(hosts()).toEqual([nocookie, nocookie, cookie]);

		await cue();
		expect(options.onPlaybackFailed).not.toHaveBeenCalled();
		await advance(startTimeout);
		expect(options.onPlaybackFailed).toHaveBeenCalledTimes(1);

		await advance(staleTimeout);
		expect(FakePlayer.instances).toHaveLength(3);
		expect(options.onPlaybackFailed).toHaveBeenCalledTimes(1);
	});

	async function exhaust(): Promise<void> {
		await start();
		await play();
		await advance(startTimeout);
		await cue();
		await advance(startTimeout);
		await cue();
		await advance(startTimeout);
	}

	it('should retry with the fallback host after giving up', async () => {
		await exhaust();

		await play();

		expect(hosts()).toEqual([nocookie, nocookie, cookie, cookie]);
	});

	it('should return to the preferred host for the next video after giving up', async () => {
		await exhaust();

		await result.rerender(<App videoId="video000002" />);

		expect(hosts()).toEqual([nocookie, nocookie, cookie, nocookie]);
		const next = await cue();
		expect(next.cueVideoById).toHaveBeenCalledWith('video000002');
		expect(options.onLoaded).toHaveBeenLastCalledWith({
			id: 'video000002',
		});
	});

	it('should keep the fallback host when it works', async () => {
		await start();
		await play();
		await advance(startTimeout);
		await cue();
		await advance(startTimeout);
		const player = await cue();
		await player.state('PLAYING');

		await result.rerender(<App videoId="video000002" />);

		expect(hosts()).toEqual([nocookie, nocookie, cookie]);
		expect(player.cueVideoById).toHaveBeenLastCalledWith('video000002');
	});

	it('should give up after replacing once when the fallback host is preferred', async () => {
		await start(cookie);
		await play();
		await advance(startTimeout);
		await cue();
		await advance(startTimeout);

		expect(hosts()).toEqual([cookie, cookie]);
		expect(options.onPlaybackFailed).toHaveBeenCalledTimes(1);
	});

	it('should resume with the same position and settings', async () => {
		const player = await start();
		player.volume = 30;
		player.muted = true;
		player.playbackRate = 1.5;
		player.currentTime = 60;
		await player.state('PLAYING');

		await player.emit('onError', 5);
		const next = await cue();

		expect(next.cueVideoById).toHaveBeenCalledWith('video000001', 60);
		expect(next.volume).toBe(30);
		expect(next.muted).toBe(true);
		expect(next.playbackRate).toBe(1.5);
		expect(next.playVideo).toHaveBeenCalledTimes(1);
		expect(options.onLoaded).toHaveBeenCalledTimes(1);
	});

	it('should not loop when playback keeps failing right after starting', async () => {
		await start();
		for (let i = 0; i < 3; i++) {
			await latest().state('PLAYING');
			await latest().emit('onError', 5);
			if (i < 2) await cue();
		}

		expect(hosts()).toEqual([nocookie, nocookie, cookie]);
		expect(options.onPlaybackFailed).toHaveBeenCalledTimes(1);
	});

	it('should forget earlier failures after stable playback', async () => {
		await start();
		await play();
		await advance(startTimeout);
		await cue();
		await latest().state('PLAYING');
		await advance(stableTimeout + 250);
		await latest().emit('onError', 5);

		expect(hosts()).toEqual([nocookie, nocookie, nocookie]);
	});

	it('should recover even if the replacement never becomes ready', async () => {
		await start();
		await play();
		await advance(startTimeout);
		await advance(startTimeout);

		expect(hosts()).toEqual([nocookie, nocookie, cookie]);
	});

	it('should be able to retry even if no replacement became ready', async () => {
		await start();
		await play();
		await advance(startTimeout);
		await advance(startTimeout);
		await advance(startTimeout);
		expect(hosts()).toEqual([nocookie, nocookie, cookie]);
		expect(options.onPlaybackFailed).toHaveBeenCalledTimes(1);

		await play();
		expect(hosts()).toEqual([nocookie, nocookie, cookie, cookie]);

		await cue();
		expect(latest().playVideo).toHaveBeenCalledTimes(1);
	});

	// YouTube reports 150 when it asks to sign in.
	it.each([5, 101, 150])(
		'should recover immediately from error %i',
		async (code) => {
			await start();
			await play();
			await latest().emit('onError', code);
			expect(hosts()).toEqual([nocookie, nocookie]);

			await cue();
			await latest().emit('onError', code);
			expect(hosts()).toEqual([nocookie, nocookie, cookie]);

			await cue();
			expect(latest().playVideo).toHaveBeenCalledTimes(1);
			await latest().emit('onError', code);
			expect(FakePlayer.instances).toHaveLength(3);
			expect(options.onPlaybackFailed).toHaveBeenCalledTimes(1);
		},
	);

	it('should report the video as loaded after recovering from an error while loading', async () => {
		result = await render(<App />);
		await latest().emit('onReady');
		await latest().emit('onError', 150);
		expect(hosts()).toEqual([nocookie, nocookie]);
		expect(options.onLoaded).not.toHaveBeenCalled();

		await cue();
		expect(options.onLoaded).toHaveBeenCalledTimes(1);
		expect(latest().playVideo).not.toHaveBeenCalled();
	});

	it.each([2, 100, 153])(
		'should not replace the player on error %i',
		async (code) => {
			await start();
			await play();
			await latest().emit('onError', code);
			await advance(bufferingTimeout);

			expect(FakePlayer.instances).toHaveLength(1);
			expect(options.onError).toHaveBeenCalledWith(code);
			expect(options.onPlaybackFailed).toHaveBeenCalledTimes(1);
		},
	);

	it('should not replace the player when autoplay is blocked', async () => {
		await start();
		await play();
		await latest().emit('onAutoplayBlocked');
		await advance(bufferingTimeout);

		expect(FakePlayer.instances).toHaveLength(1);
	});

	it.each(['PLAYING', 'PAUSED'] as const)(
		'should not replace the player once it is %s',
		async (state) => {
			await start();
			await play();
			await latest().state(state);
			await advance(bufferingTimeout);

			expect(FakePlayer.instances).toHaveLength(1);
		},
	);

	it('should wait longer while buffering', async () => {
		await start();
		await play();
		await latest().state('BUFFERING');

		await advance(bufferingTimeout - 1);
		expect(FakePlayer.instances).toHaveLength(1);

		await advance(1);
		expect(FakePlayer.instances).toHaveLength(2);
	});

	it('should wait for the network while offline', async () => {
		const onLine = vi
			.spyOn(navigator, 'onLine', 'get')
			.mockReturnValue(false);
		await start();
		await play();
		await advance(startTimeout * 5);
		expect(FakePlayer.instances).toHaveLength(1);

		onLine.mockReturnValue(true);
		await advance(startTimeout);
		expect(hosts()).toEqual([nocookie, nocookie]);
	});
});

describe('a video loaded long ago', () => {
	it('should replace the player when playing it again', async () => {
		const player = await start();
		player.currentTime = 90;
		await player.state('PLAYING');
		await player.state('PAUSED');
		await advance(staleTimeout);
		expect(FakePlayer.instances).toHaveLength(1);

		await play();
		expect(player.playVideo).not.toHaveBeenCalled();
		expect(hosts()).toEqual([nocookie, nocookie]);

		const next = await cue();
		expect(next.cueVideoById).toHaveBeenCalledWith('video000001', 90);
		expect(next.playVideo).toHaveBeenCalledTimes(1);
	});

	it('should keep the player when it was loaded more recently', async () => {
		const player = await start();
		await player.state('PLAYING');
		await player.state('PAUSED');
		await advance(staleTimeout - 1000);
		await play();

		expect(FakePlayer.instances).toHaveLength(1);
		expect(player.playVideo).toHaveBeenCalledTimes(1);
	});

	it('should count from when it was loaded, not from when it was paused', async () => {
		const player = await start();
		await advance(staleTimeout - 60_000);
		await play();
		await player.state('PLAYING');
		await player.state('PAUSED');
		await advance(60_000);

		await play();

		expect(FakePlayer.instances).toHaveLength(2);
	});

	it('should not be interrupted while it plays', async () => {
		const player = await start();
		await play();
		await player.state('PLAYING');
		// Jumps ahead, as reporting the time all along would take seconds.
		vi.setSystemTime(Date.now() + staleTimeout);
		await advance(1000);

		await play();

		expect(FakePlayer.instances).toHaveLength(1);
	});

	it('should count again from when another video is loaded', async () => {
		await start();
		await advance(staleTimeout - 60_000);
		await result.rerender(<App videoId="video000002" />);
		await latest().state('CUED');
		await advance(60_000);

		await play();

		expect(FakePlayer.instances).toHaveLength(1);
	});

	it('should load another video into a new player', async () => {
		await start();
		await advance(staleTimeout);

		await result.rerender(<App videoId="video000002" />);
		const next = await cue();

		expect(hosts()).toEqual([nocookie, nocookie]);
		expect(next.cueVideoById).toHaveBeenCalledWith('video000002');
		expect(options.onLoaded).toHaveBeenLastCalledWith({
			id: 'video000002',
		});
	});
});
