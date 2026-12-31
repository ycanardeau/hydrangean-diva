import type { IPlayQueueItemStore } from '@/features/media-player/interfaces/IPlayQueueItemStore';
import type { IPlayerController, TimeEvent } from '@aigamo/nostalgic-diva';

export interface IMiniPlayerStore {
	readonly controller: IPlayerController;
	readonly currentItem: IPlayQueueItemStore | undefined;
	readonly playbackFailed: boolean;
	/** Pauses the video too, as it must not play out of sight. */
	hideVideo(): Promise<void>;
	showVideo(): Promise<void>;
	retry(): Promise<void>;
	onLoaded(): Promise<void>;
	onPlay(): void;
	onPause(): void;
	onEnded(): Promise<void>;
	onPlaybackFailed(): void;
	onTimeUpdate(event: TimeEvent): void;
	onControllerChange(value: IPlayerController): void;
}
