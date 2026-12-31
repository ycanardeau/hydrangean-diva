import type { IBottomBarStore } from '@/features/media-player/interfaces/IBottomBarStore';
import type { IMiniPlayerStore } from '@/features/media-player/interfaces/IMiniPlayerStore';
import type { IPlayQueueItemStore } from '@/features/media-player/interfaces/IPlayQueueItemStore';
import type { IPlayQueueStore } from '@/features/media-player/interfaces/IPlayQueueStore';
import type { IPlayerStore } from '@/features/media-player/interfaces/IPlayerStore';
import { RepeatMode } from '@/features/media-player/interfaces/RepeatMode';
import type { IPlayerController, TimeEvent } from '@aigamo/nostalgic-diva';
import { actionBound, computed, makeObservable, observable } from 'mobx';

export class MiniPlayerStore implements IMiniPlayerStore {
	private failedItem?: IPlayQueueItemStore;

	constructor(
		private readonly player: IPlayerStore,
		private readonly playQueue: IPlayQueueStore,
		private readonly bottomBar: IBottomBarStore,
	) {
		makeObservable<this, 'failedItem'>(this, {
			failedItem: observable,
			interacted: computed,
			controller: computed,
			currentItem: computed,
			playbackFailed: computed,
			hideVideo: actionBound,
			showVideo: actionBound,
			retry: actionBound,
			onLoaded: actionBound,
			onPlay: actionBound,
			onPause: actionBound,
			onEnded: actionBound,
			onPlaybackFailed: actionBound,
			onTimeUpdate: actionBound,
			onControllerChange: actionBound,
		});
	}

	get interacted(): boolean {
		return this.playQueue.interacted;
	}

	get controller(): IPlayerController {
		return this.player.controller;
	}

	get currentItem(): IPlayQueueItemStore | undefined {
		return this.playQueue.currentItem;
	}

	get playbackFailed(): boolean {
		return (
			this.failedItem !== undefined &&
			this.failedItem === this.currentItem
		);
	}

	async hideVideo(): Promise<void> {
		if (this.player.playing) {
			await this.controller.pause();
		}

		this.player.setIsVideoHidden(true);
	}

	async showVideo(): Promise<void> {
		this.player.setIsVideoHidden(false);

		await this.controller.play();
	}

	async retry(): Promise<void> {
		this.failedItem = undefined;

		await this.controller.play();
	}

	async onLoaded(): Promise<void> {
		if (!this.interacted) {
			return;
		}

		this.player.setIsVideoHidden(false);

		await this.controller.play();
	}

	onPlay(): void {
		this.failedItem = undefined;

		this.player.onPlay();
	}

	onPause(): void {
		this.player.onPause();
	}

	async onEnded(): Promise<void> {
		switch (this.bottomBar.repeat) {
			case RepeatMode.One:
				await this.controller.setCurrentTime(0);
				break;

			case RepeatMode.Off:
			case RepeatMode.All:
				if (this.playQueue.isLastItem) {
					switch (this.bottomBar.repeat) {
						case RepeatMode.Off:
							this.player.onEnded();
							break;

						case RepeatMode.All:
							if (this.playQueue.hasMultipleItems) {
								await this.playQueue.goToFirst();
							} else {
								await this.controller.setCurrentTime(0);
							}
							break;
					}
				} else {
					await this.playQueue.next();
				}
				break;
		}
	}

	onPlaybackFailed(): void {
		this.failedItem = this.currentItem;

		this.player.onPlaybackFailed();
	}

	onTimeUpdate(event: TimeEvent): void {
		this.player.onTimeUpdate(event);
	}

	onControllerChange(value: IPlayerController): void {
		this.player.onControllerChange(value);
	}
}
