import type { IPlayerController, TimeEvent } from '@aigamo/nostalgic-diva';

export interface IPlayerStore {
	readonly controller: IPlayerController;
	readonly playing: boolean;
	readonly percent: number;
	readonly seconds: number;
	/** Whether the video is out of sight on phones. Never while it plays, which YouTube forbids. */
	readonly isVideoHidden: boolean;
	setPercent(value: number): void;
	setSeeking(value: boolean): void;
	setIsVideoHidden(value: boolean): void;
	onControllerChange(value: IPlayerController): void;
	onPlay(): void;
	onPause(): void;
	onEnded(): void;
	onPlaybackFailed(): void;
	onTimeUpdate({ percent, seconds }: TimeEvent): void;
}
