import type { IPlayQueueStore } from '@/features/media-player/interfaces/IPlayQueueStore';
import type { IPlaylistItemStore } from '@/features/media-player/interfaces/IPlaylistItemStore';
import type { IPlaylistStore } from '@/features/media-player/interfaces/IPlaylistStore';
import type { PlayQueueItemDto } from '@/features/media-player/interfaces/PlayQueueItemDto';
import type { PlayerType } from '@aigamo/nostalgic-diva';
import { actionBound, computed, makeObservable, observable } from 'mobx';

export class PlaylistItemStore implements IPlaylistItemStore {
	static nextId = 1;

	readonly id: number;
	isSelected = false;

	constructor(
		readonly playQueue: IPlayQueueStore,
		readonly playlist: IPlaylistStore,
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

		this.id = PlaylistItemStore.nextId++;
	}

	static fromDto(
		playQueue: IPlayQueueStore,
		playlist: IPlaylistStore,
		dto: PlayQueueItemDto,
	): IPlaylistItemStore {
		return new PlaylistItemStore(playQueue, playlist, dto);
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
		return false; /* TODO */
	}

	get index(): number {
		return this.playlist.items.indexOf(this);
	}

	get isFirst(): boolean {
		return this.index === 0;
	}

	get isLast(): boolean {
		return this.index === this.playlist.items.length - 1;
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
		return this.playlist.hasMultipleItems;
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
		this.playQueue.clearAndSetItems([
			this.playQueue.createItemFromDto(this.dto),
		]);
		return Promise.resolve();
	}

	remove(): Promise<void> {
		return this.playlist.removeItems([this]);
	}

	playFirst(): Promise<void> {
		return this.playQueue.playFirst([
			this.playQueue.createItemFromDto(this.dto),
		]);
	}

	playNext(): Promise<void> {
		return this.playQueue.playNext([
			this.playQueue.createItemFromDto(this.dto),
		]);
	}

	addToPlayQueue(): Promise<void> {
		return this.playQueue.addItems([
			this.playQueue.createItemFromDto(this.dto),
		]);
	}

	moveToTop(): void {
		this.playlist.moveItem(this, 0);
	}

	moveToBottom(): void {
		this.playlist.moveItem(this, this.playlist.items.length - 1);
	}

	removeToTop(): Promise<void> {
		return this.playlist.removeItemsAbove(this);
	}

	removeOthers(): Promise<void> {
		return this.playlist.removeOtherItems(this);
	}
}
