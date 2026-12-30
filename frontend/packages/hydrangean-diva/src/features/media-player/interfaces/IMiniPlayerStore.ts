import type { IPlayQueueItemStore } from '@/features/media-player/interfaces/IPlayQueueItemStore';
import type { IPlayerController, TimeEvent } from '@aigamo/nostalgic-diva';

export interface IMiniPlayerStore {
	readonly controller: IPlayerController;
	readonly currentItem: IPlayQueueItemStore | undefined;
	readonly playbackFailed: boolean;
	retry(): Promise<void>;
	onLoaded(): Promise<void>;
	onPlay(): void;
	onPause(): void;
	onEnded(): Promise<void>;
	onPlaybackFailed(): void;
	onTimeUpdate(event: TimeEvent): void;
	onControllerChange(value: IPlayerController): void;
}
