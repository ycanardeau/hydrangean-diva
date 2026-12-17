import type { IPlayQueueItemStore } from '@/features/media-player/interfaces/IPlayQueueItemStore';
import type { IPlayQueueStore } from '@/features/media-player/interfaces/IPlayQueueStore';
import type { PlayQueueItemDto } from '@/features/media-player/interfaces/PlayQueueItemDto';
import type { PlayerType } from '@aigamo/nostalgic-diva';
import { actionBound, computed, makeObservable, observable } from 'mobx';

export class PlayQueueItemStore implements IPlayQueueItemStore {
	static nextId = 1;

	readonly id: number;
	isSelected = false;

	constructor(
		readonly playQueue: IPlayQueueStore,
		readonly dto: PlayQueueItemDto,
	) {
		makeObservable(this, {
			isSelected: observable,
			isCurrent: computed,
			index: computed,
			isFirst: computed,
			isLast: computed,
			canMoveToTop: computed,
			canMoveToBottom: computed,
			canRemoveToTop: computed,
			canRemoveOthers: computed,
			unselect: actionBound,
			select: actionBound,
			toggleSelected: actionBound,
			play: actionBound,
			remove: actionBound,
			playFirst: actionBound,
			playNext: actionBound,
			addToPlayQueue: actionBound,
			moveToTop: actionBound,
			moveToBottom: actionBound,
			removeToTop: actionBound,
			removeOthers: actionBound,
		});

		this.id = PlayQueueItemStore.nextId++;
	}

	static fromDto(
		playQueue: IPlayQueueStore,
		dto: PlayQueueItemDto,
	): IPlayQueueItemStore {
		return new PlayQueueItemStore(playQueue, dto);
	}

	get url(): string {
		return this.dto.url;
	}

	get type(): PlayerType {
		return this.dto.type;
	}

	get videoId(): string {
		return this.dto.videoId;
	}

	get title(): string {
		return this.dto.title;
	}

	get isCurrent(): boolean {
		return this.playQueue.currentItem === this;
	}

	get index(): number {
		return this.playQueue.items.indexOf(this);
	}

	get isFirst(): boolean {
		return this.index === 0;
	}

	get isLast(): boolean {
		return this.index === this.playQueue.items.length - 1;
	}

	get canMoveToTop(): boolean {
		return !this.isFirst;
	}

	get canMoveToBottom(): boolean {
		return !this.isLast;
	}

	get canRemoveToTop(): boolean {
		return !this.isFirst;
	}

	get canRemoveOthers(): boolean {
		return this.playQueue.hasMultipleItems;
	}

	clone(): IPlayQueueItemStore {
		return this.playQueue.createItemFromDto(this.dto);
	}

	unselect(): void {
		this.isSelected = false;
	}

	select(): void {
		this.isSelected = true;
	}

	toggleSelected(): void {
		this.isSelected = !this.isSelected;
	}

	play(): Promise<void> {
		this.playQueue.setCurrentItem(this);
		return Promise.resolve();
	}

	remove(): Promise<void> {
		return this.playQueue.removeItems([this]);
	}

	playFirst(): Promise<void> {
		return this.playQueue.playFirst([this.clone()]);
	}

	playNext(): Promise<void> {
		return this.playQueue.playNext([this.clone()]);
	}

	addToPlayQueue(): Promise<void> {
		return this.playQueue.addItems([this.clone()]);
	}

	moveToTop(): void {
		this.playQueue.moveItem(this, 0);
	}

	moveToBottom(): void {
		this.playQueue.moveItem(this, this.playQueue.items.length - 1);
	}

	removeToTop(): Promise<void> {
		return this.playQueue.removeItemsAbove(this);
	}

	removeOthers(): Promise<void> {
		return this.playQueue.removeOtherItems(this);
	}
}
