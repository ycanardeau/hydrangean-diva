import type { IPlayQueueItemStore } from '@/features/media-player/interfaces/IPlayQueueItemStore';
import type { IPlayQueueStore } from '@/features/media-player/interfaces/IPlayQueueStore';
import {
	type PlayQueueDto,
	PlayQueueDtoSchema,
} from '@/features/media-player/interfaces/PlayQueueDto';
import type { PlayQueueItemDto } from '@/features/media-player/interfaces/PlayQueueItemDto';
import { PlayQueueItemStore } from '@/features/media-player/stores/PlayQueueItemStore';
import { getOrAddSchema } from '@/shared/stores/getOrAddSchema';
import type { IStateStore } from '@aigamo/route-sphere';
import { pull } from 'lodash-es';
import {
	actionBound,
	computed,
	computedStruct,
	makeObservable,
	observable,
} from 'mobx';

class PlayQueueLocalStorageStateStore implements IStateStore<PlayQueueDto> {
	constructor(private readonly playQueue: PlayQueueStore) {
		makeObservable(this, {
			state: computedStruct,
		});
	}

	get state(): PlayQueueDto {
		return {
			version: '1.0',
			items: this.playQueue.items.map((item) => item.dto),
			currentIndex: this.playQueue.currentIndex,
		};
	}
	set state(value: PlayQueueDto) {
		this.playQueue.items =
			value.items?.map((item) =>
				this.playQueue.createItemFromDto(item),
			) ?? [];
		this.playQueue.currentIndex = value.currentIndex;
	}

	validateState(state: unknown): state is PlayQueueDto {
		return getOrAddSchema(PlayQueueDtoSchema, 'PlayQueueDto')(state);
	}
}

export class PlayQueueStore implements IPlayQueueStore {
	interacted = false;
	readonly localStorageState: PlayQueueLocalStorageStateStore;
	items: IPlayQueueItemStore[] = [];
	// The item last toggled, from which Shift+click extends the selection.
	private selectionAnchor: IPlayQueueItemStore | undefined;
	currentId: number | undefined;

	constructor() {
		makeObservable(this, {
			interacted: observable,
			items: observable,
			currentId: observable,
			isEmpty: computed,
			canClear: computed,
			currentItem: computed,
			canPlay: computed,
			canPause: computed,
			hasMultipleItems: computed,
			currentIndex: computed,
			hasPreviousItem: computed,
			hasNextItem: computed,
			isLastItem: computed,
			selectedItems: computed,
			allItemsSelected: computed,
			hasSelectedItems: computed,
			selectedItemsOrAllItems: computed,
			canAddSelectedItems: computed,
			canPlaySelectedItemsNext: computed,
			canRemoveSelectedItems: computed,
			setItems: actionBound,
			interact: actionBound,
			clear: actionBound,
			unselectAll: actionBound,
			selectAll: actionBound,
			toggleItemSelected: actionBound,
			setCurrentItem: actionBound,
			setNextItems: actionBound,
			clearAndSetItems: actionBound,
			playNext: actionBound,
			playSelectedItemsNext: actionBound,
			addItems: actionBound,
			addSelectedItems: actionBound,
			playFirst: actionBound,
			moveItem: actionBound,
			goToFirst: actionBound,
			removeItems: actionBound,
			removeSelectedItems: actionBound,
			removeOtherItems: actionBound,
			removeItemsAbove: actionBound,
			previous: actionBound,
			next: actionBound,
			addItemFromDto: actionBound,
		});

		this.localStorageState = new PlayQueueLocalStorageStateStore(this);
	}

	createItemFromDto(dto: PlayQueueItemDto): IPlayQueueItemStore {
		return PlayQueueItemStore.fromDto(this, {
			url: dto.url,
			type: dto.type,
			videoId: dto.videoId,
			title: dto.title,
		});
	}

	get isEmpty(): boolean {
		return this.items.length === 0;
	}

	get canClear(): boolean {
		return !this.isEmpty;
	}

	get currentItem(): IPlayQueueItemStore | undefined {
		return this.items.find((item) => item.id === this.currentId);
	}

	get canPlay(): boolean {
		return this.currentItem !== undefined;
	}

	get canPause(): boolean {
		return this.currentItem !== undefined;
	}

	get hasMultipleItems(): boolean {
		return this.items.length > 1;
	}

	get currentIndex(): number | undefined {
		return this.currentId !== undefined
			? this.items.findIndex((item) => item.id === this.currentId)
			: undefined;
	}
	set currentIndex(value: number | undefined) {
		this.currentId =
			value !== undefined ? this.items.at(value)?.id : undefined;
	}

	get hasPreviousItem(): boolean {
		return (
			this.hasMultipleItems &&
			this.currentIndex !== undefined &&
			this.currentIndex > 0
		);
	}

	get hasNextItem(): boolean {
		return (
			this.hasMultipleItems &&
			this.currentIndex !== undefined &&
			this.currentIndex < this.items.length - 1
		);
	}

	get isLastItem(): boolean {
		return (
			this.currentIndex !== undefined &&
			this.currentIndex === this.items.length - 1
		);
	}

	get selectedItems(): IPlayQueueItemStore[] {
		return this.items.filter((item) => item.isSelected);
	}

	get allItemsSelected(): boolean {
		return this.selectedItems.length === this.items.length;
	}

	get hasSelectedItems(): boolean {
		return this.selectedItems.length > 0;
	}

	get selectedItemsOrAllItems(): IPlayQueueItemStore[] {
		return this.hasSelectedItems ? this.selectedItems : this.items;
	}

	get canAddSelectedItems(): boolean {
		return !this.isEmpty && this.hasSelectedItems;
	}

	get canPlaySelectedItemsNext(): boolean {
		return !this.isEmpty && this.hasSelectedItems;
	}

	get canRemoveSelectedItems(): boolean {
		return !this.isEmpty && this.hasSelectedItems;
	}

	setItems(value: IPlayQueueItemStore[]): void {
		this.items = value;
	}

	interact(): void {
		this.interacted = true;
	}

	clear(): void {
		this.interact();

		this.currentIndex = undefined;
		this.items = [];
	}

	unselectAll(): void {
		for (const item of this.items) {
			item.unselect();
		}
	}

	selectAll(): void {
		for (const item of this.items) {
			item.select();
		}
	}

	toggleItemSelected(
		item: IPlayQueueItemStore,
		extendSelection = false,
	): void {
		const anchorIndex =
			this.selectionAnchor !== undefined
				? this.items.indexOf(this.selectionAnchor)
				: -1;

		if (extendSelection && anchorIndex !== -1) {
			// Apply the new state of the item to the whole range.
			const isSelected = !item.isSelected;
			const index = this.items.indexOf(item);
			for (const rangeItem of this.items.slice(
				Math.min(anchorIndex, index),
				Math.max(anchorIndex, index) + 1,
			)) {
				if (isSelected) {
					rangeItem.select();
				} else {
					rangeItem.unselect();
				}
			}
		} else {
			item.toggleSelected();
		}

		this.selectionAnchor = item;
	}

	setCurrentItem(item: IPlayQueueItemStore | undefined): void {
		this.interact();

		this.currentId = item?.id;
	}

	setNextItems(items: IPlayQueueItemStore[]): void {
		if (this.currentIndex === undefined) {
			return;
		}

		this.items.splice(this.currentIndex + 1, 0, ...items);
	}

	clearAndSetItems(items: IPlayQueueItemStore[]): void {
		this.clear();

		this.setCurrentItem(items[0]);

		this.setNextItems(items);
	}

	async playNext(items: IPlayQueueItemStore[]): Promise<void> {
		if (this.isEmpty) {
			this.clearAndSetItems(items);
			return;
		}

		this.setNextItems(items);
	}

	async playSelectedItemsNext(): Promise<void> {
		await this.playNext(
			this.selectedItemsOrAllItems.map((item) => item.clone()),
		);

		this.unselectAll();
	}

	async addItems(items: IPlayQueueItemStore[]): Promise<void> {
		if (this.isEmpty) {
			this.clearAndSetItems(items);
			return;
		}

		this.items.push(...items);
	}

	async addSelectedItems(): Promise<void> {
		await this.addItems(
			this.selectedItemsOrAllItems.map((item) => item.clone()),
		);

		this.unselectAll();
	}

	async playFirst(items: IPlayQueueItemStore[]): Promise<void> {
		if (this.isEmpty) {
			this.clearAndSetItems(items);
			return;
		}

		const { currentIndex } = this;
		if (currentIndex === undefined) {
			return;
		}

		this.interact();

		this.items.splice(currentIndex, 0, ...items);
		this.currentIndex = currentIndex;
	}

	moveItem(item: IPlayQueueItemStore, index: number): void {
		const element = this.items.splice(this.items.indexOf(item), 1)[0];
		this.items.splice(index, 0, element);
	}

	async goToFirst(): Promise<void> {
		if (this.currentIndex === undefined) {
			return;
		}

		this.currentIndex = 0;
	}

	async removeItems(items: IPlayQueueItemStore[]): Promise<void> {
		// Note: We need to remove the current (if any) and other (previous and/or next) items separately,
		// so that the current index can be set properly even if the current item was removed.

		// Capture the current item.
		const { currentItem } = this;

		// First, remove items that are not equal to the current one.
		pull(this.items, ...items.filter((item) => item !== currentItem));

		// Capture the current index.
		const { currentIndex, isLastItem } = this;

		// Then, remove the current item if any.
		pull(
			this.items,
			items.find((item) => item === currentItem),
		);

		// If the current item differs from the captured one, then it means that the current item was removed from the play queue.
		if (this.currentItem !== currentItem) {
			this.interact();

			if (isLastItem) {
				// Start over the playlist from the beginning.
				await this.goToFirst();
			} else {
				// Set the current index to the captured one.
				this.currentIndex = currentIndex;
			}
		}
	}

	async removeSelectedItems(): Promise<void> {
		await this.removeItems(this.selectedItemsOrAllItems);

		this.unselectAll();
	}

	async removeOtherItems(item: IPlayQueueItemStore): Promise<void> {
		const itemId = item.id;
		return this.removeItems(
			this.items.filter((item) => item.id !== itemId),
		);
	}

	async removeItemsAbove(item: IPlayQueueItemStore): Promise<void> {
		const itemIndex = this.items.indexOf(item);
		return this.removeItems(
			this.items.filter((_, index) => index < itemIndex),
		);
	}

	async previous(): Promise<void> {
		if (this.currentIndex === undefined) {
			return;
		}

		if (!this.hasPreviousItem) {
			return;
		}

		this.interact();

		this.currentIndex--;
	}

	async next(): Promise<void> {
		if (this.currentIndex === undefined) {
			return;
		}

		if (!this.hasNextItem) {
			return;
		}

		this.interact();

		this.currentIndex++;
	}

	addItemFromDto(dto: PlayQueueItemDto): Promise<void> {
		const item = this.createItemFromDto(dto);

		return this.addItems([item]);
	}
}
