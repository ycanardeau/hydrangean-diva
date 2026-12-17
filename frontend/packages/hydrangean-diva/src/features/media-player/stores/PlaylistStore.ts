import type { IPlayQueueStore } from '@/features/media-player/interfaces/IPlayQueueStore';
import type { IPlaylistItemStore } from '@/features/media-player/interfaces/IPlaylistItemStore';
import type { IPlaylistStore } from '@/features/media-player/interfaces/IPlaylistStore';
import {
	type PlayQueueItemDto,
	PlayQueueItemDtoSchema,
} from '@/features/media-player/interfaces/PlayQueueItemDto';
import { PlaylistItemStore } from '@/features/media-player/stores/PlaylistItemStore';
import { getOrAddSchema } from '@/shared/stores/getOrAddSchema';
import type { IStateStore } from '@aigamo/route-sphere';
import type { JSONSchemaType } from 'ajv';
import { pull } from 'lodash-es';
import {
	actionBound,
	computed,
	computedStruct,
	makeObservable,
	observable,
} from 'mobx';

interface PlaylistLocalStorageState {
	readonly version?: '1.0';
	readonly items?: PlayQueueItemDto[];
}

const PlaylistLocalStorageStateSchema: JSONSchemaType<PlaylistLocalStorageState> =
	{
		type: 'object',
		properties: {
			version: {
				type: 'string',
				nullable: true,
			},
			items: {
				type: 'array',
				nullable: true,
				items: PlayQueueItemDtoSchema,
			},
		},
	};

class PlaylistLocalStorageStateStore implements IStateStore<PlaylistLocalStorageState> {
	constructor(private readonly playlist: PlaylistStore) {
		makeObservable(this, {
			state: computedStruct,
		});
	}

	get state(): PlaylistLocalStorageState {
		return {
			version: '1.0',
			items: this.playlist.items.map((item) => item.dto),
		};
	}
	set state(value: PlaylistLocalStorageState) {
		this.playlist.items =
			value.items?.map((item) => this.playlist.createItemFromDto(item)) ??
			[];
	}

	validateState(state: unknown): state is PlaylistLocalStorageState {
		return getOrAddSchema(
			PlaylistLocalStorageStateSchema,
			'PlaylistLocalStorageState',
		)(state);
	}
}

export class PlaylistStore implements IPlaylistStore {
	readonly localStorageState: PlaylistLocalStorageStateStore;
	items: IPlaylistItemStore[] = [];
	// The item last toggled, from which Shift+click extends the selection.
	private selectionAnchor: IPlaylistItemStore | undefined;

	constructor(private readonly playQueue: IPlayQueueStore) {
		makeObservable(this, {
			items: observable,
			isEmpty: computed,
			hasMultipleItems: computed,
			selectedItems: computed,
			allItemsSelected: computed,
			hasSelectedItems: computed,
			selectedItemsOrAllItems: computed,
			canAddSelectedItems: computed,
			canPlaySelectedItemsNext: computed,
			canRemoveSelectedItems: computed,
			setItems: actionBound,
			unselectAll: actionBound,
			selectAll: actionBound,
			toggleItemSelected: actionBound,
			playSelectedItemsNext: actionBound,
			addSelectedItems: actionBound,
			addItems: actionBound,
			moveItem: actionBound,
			removeItems: actionBound,
			removeSelectedItems: actionBound,
			removeOtherItems: actionBound,
			removeItemsAbove: actionBound,
			addItemFromDto: actionBound,
			playAll: actionBound,
		});

		this.localStorageState = new PlaylistLocalStorageStateStore(this);
	}

	createItemFromDto(dto: PlayQueueItemDto): IPlaylistItemStore {
		return PlaylistItemStore.fromDto(this.playQueue, this, {
			url: dto.url,
			type: dto.type,
			videoId: dto.videoId,
			title: dto.title,
		});
	}

	get isEmpty(): boolean {
		return this.items.length === 0;
	}

	get hasMultipleItems(): boolean {
		return this.items.length > 1;
	}

	get selectedItems(): IPlaylistItemStore[] {
		return this.items.filter((item) => item.isSelected);
	}

	get allItemsSelected(): boolean {
		return this.selectedItems.length === this.items.length;
	}

	get hasSelectedItems(): boolean {
		return this.selectedItems.length > 0;
	}

	get selectedItemsOrAllItems(): IPlaylistItemStore[] {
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

	setItems(value: IPlaylistItemStore[]): void {
		this.items = value;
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
		item: IPlaylistItemStore,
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

	async playSelectedItemsNext(): Promise<void> {
		await this.playQueue.playNext(
			this.selectedItemsOrAllItems.map((item) =>
				this.playQueue.createItemFromDto(item.dto),
			),
		);

		this.unselectAll();
	}

	async addSelectedItems(): Promise<void> {
		await this.playQueue.addItems(
			this.selectedItemsOrAllItems.map((item) =>
				this.playQueue.createItemFromDto(item.dto),
			),
		);

		this.unselectAll();
	}

	async addItems(items: IPlaylistItemStore[]): Promise<void> {
		this.items.push(...items);
	}

	moveItem(item: IPlaylistItemStore, index: number): void {
		const element = this.items.splice(this.items.indexOf(item), 1)[0];
		this.items.splice(index, 0, element);
	}

	async removeItems(items: IPlaylistItemStore[]): Promise<void> {
		pull(this.items, ...items);
	}

	async removeSelectedItems(): Promise<void> {
		await this.removeItems(this.selectedItemsOrAllItems);

		this.unselectAll();
	}

	async removeOtherItems(item: IPlaylistItemStore): Promise<void> {
		const itemId = item.id;
		return this.removeItems(
			this.items.filter((item) => item.id !== itemId),
		);
	}

	async removeItemsAbove(item: IPlaylistItemStore): Promise<void> {
		const itemIndex = this.items.indexOf(item);
		return this.removeItems(
			this.items.filter((_, index) => index < itemIndex),
		);
	}

	addItemFromDto(dto: PlayQueueItemDto): Promise<void> {
		const item = this.createItemFromDto(dto);

		return this.addItems([item]);
	}

	playAll(): Promise<void> {
		this.playQueue.clearAndSetItems(
			this.items.map((item) =>
				this.playQueue.createItemFromDto(item.dto),
			),
		);
		return Promise.resolve();
	}
}
