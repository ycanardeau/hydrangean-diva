import type { IBottomBarStore } from '@/features/media-player/interfaces/IBottomBarStore';
import type { IPlayQueueItemStore } from '@/features/media-player/interfaces/IPlayQueueItemStore';
import type { IPlayQueueStore } from '@/features/media-player/interfaces/IPlayQueueStore';
import type { IPlayerStore } from '@/features/media-player/interfaces/IPlayerStore';
import { RepeatMode } from '@/features/media-player/interfaces/RepeatMode';
import { getOrAddSchema } from '@/shared/stores/getOrAddSchema';
import type { IPlayerController } from '@aigamo/nostalgic-diva';
import type { IStateStore } from '@aigamo/route-sphere';
import type { JSONSchemaType } from 'ajv';
import {
	actionBound,
	computed,
	computedStruct,
	makeObservable,
	observable,
} from 'mobx';

interface BottomBarLocalStorageState {
	repeat?: RepeatMode;
	shuffle?: boolean;
}

export const BottomBarLocalStorageStateSchema: JSONSchemaType<BottomBarLocalStorageState> =
	{
		type: 'object',
		properties: {
			repeat: {
				type: 'string',
				enum: Object.values(RepeatMode),
				nullable: true,
			},
			shuffle: {
				type: 'boolean',
				nullable: true,
			},
		},
	};

class BottomBarLocalStorageStateStore implements IStateStore<BottomBarLocalStorageState> {
	constructor(private readonly bottomBar: BottomBarStore) {
		makeObservable(this, {
			state: computedStruct,
		});
	}

	get state(): BottomBarLocalStorageState {
		return {
			repeat: this.bottomBar.repeat,
			shuffle: this.bottomBar.shuffle,
		};
	}
	set state(value: BottomBarLocalStorageState) {
		this.bottomBar.repeat = value.repeat ?? RepeatMode.Off;
		this.bottomBar.shuffle = value.shuffle ?? false;
	}

	validateState(state: unknown): state is BottomBarLocalStorageState {
		return getOrAddSchema(
			BottomBarLocalStorageStateSchema,
			'BottomBarLocalStorageState',
		)(state);
	}
}

export class BottomBarStore implements IBottomBarStore {
	readonly localStorageState: BottomBarLocalStorageStateStore;
	repeat = RepeatMode.Off;
	shuffle = false;

	constructor(
		private readonly player: IPlayerStore,
		private readonly playQueue: IPlayQueueStore,
	) {
		makeObservable(this, {
			repeat: observable,
			shuffle: observable,
			controller: computed,
			playing: computed,
			percent: computed,
			canSeek: computed,
			currentItem: computed,
			canToggleRepeat: computed,
			canToggleShuffle: computed,
			canPlay: computed,
			canPause: computed,
			canPrevious: computed,
			canNext: computed,
			canSkipBack10: computed,
			canSkipForward30: computed,
			canRemoveFromPlayQueue: computed,
			setPercent: actionBound,
			setSeeking: actionBound,
			toggleRepeat: actionBound,
			toggleShuffle: actionBound,
			play: actionBound,
			pause: actionBound,
			previous: actionBound,
			next: actionBound,
			skipBack10: actionBound,
			skipForward30: actionBound,
			removeFromPlayQueue: actionBound,
		});

		this.localStorageState = new BottomBarLocalStorageStateStore(this);
	}

	get controller(): IPlayerController {
		return this.player.controller;
	}

	get playing(): boolean {
		return this.player.playing;
	}

	get percent(): number {
		return this.player.percent;
	}

	get canSeek(): boolean {
		return (
			!this.playQueue.isEmpty &&
			this.controller.supports('setCurrentTime')
		);
	}

	get currentItem(): IPlayQueueItemStore | undefined {
		return this.playQueue.currentItem;
	}

	get canToggleRepeat(): boolean {
		return true;
	}

	get canToggleShuffle(): boolean {
		return false; /* TODO */
	}

	get canPlay(): boolean {
		return this.playQueue.canPlay && this.controller.supports('play');
	}

	get canPause(): boolean {
		return this.playQueue.canPause && this.controller.supports('pause');
	}

	get canPrevious(): boolean {
		return !this.playQueue.isEmpty;
	}

	get canNext(): boolean {
		return this.playQueue.hasNextItem;
	}

	get canSkipBack10(): boolean {
		return this.canSeek;
	}

	get canSkipForward30(): boolean {
		return this.canSeek;
	}

	get canRemoveFromPlayQueue(): boolean {
		return !this.playQueue.isEmpty;
	}

	setPercent(value: number): void {
		this.player.setPercent(value);
	}

	setSeeking(value: boolean): void {
		this.player.setSeeking(value);
	}

	toggleRepeat(): void {
		switch (this.repeat) {
			case RepeatMode.Off:
				this.repeat = RepeatMode.All;
				break;
			case RepeatMode.All:
				this.repeat = RepeatMode.One;
				break;
			case RepeatMode.One:
				this.repeat = RepeatMode.Off;
				break;
		}
	}

	toggleShuffle(): void {
		this.shuffle = !this.shuffle;
	}

	play(): Promise<void> {
		this.player.setIsVideoHidden(false);

		return this.controller.play();
	}

	pause(): Promise<void> {
		return this.controller.pause();
	}

	async previous(): Promise<void> {
		if (this.playQueue.hasPreviousItem) {
			const currentTime = await this.controller.getCurrentTime();
			if (currentTime === undefined || currentTime < 5) {
				await this.playQueue.previous();
			} else {
				await this.controller.setCurrentTime(0);
			}
		} else {
			await this.controller.setCurrentTime(0);
		}
	}

	next(): Promise<void> {
		return this.playQueue.next();
	}

	async skipBack10(): Promise<void> {
		const currentTime = await this.controller.getCurrentTime();

		if (currentTime !== undefined) {
			await this.controller.setCurrentTime(currentTime - 10);
		}
	}

	async skipForward30(): Promise<void> {
		const currentTime = await this.controller.getCurrentTime();

		if (currentTime !== undefined) {
			await this.controller.setCurrentTime(currentTime + 30);
		}
	}

	async removeFromPlayQueue(): Promise<void> {
		if (this.currentItem !== undefined) {
			await this.playQueue.removeItems([this.currentItem]);
		}
	}
}
