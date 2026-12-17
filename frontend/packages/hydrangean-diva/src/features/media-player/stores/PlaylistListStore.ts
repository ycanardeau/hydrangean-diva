import type { IPlaylistListItemStore } from '@/features/media-player/interfaces/IPlaylistListItemStore';
import type { IPlaylistListStore } from '@/features/media-player/interfaces/IPlaylistListStore';
import { PlaylistListItemStore } from '@/features/media-player/stores/PlaylistListItemStore';
import type { IStateStore } from '@aigamo/route-sphere';
import { pull } from 'lodash-es';
import { actionBound, computedStruct, makeObservable, observable } from 'mobx';

interface PlaylistListLocalStorageState {
	items?: {
		id: string;
		name: string;
	}[];
}

class PlaylistListLocalStorageStateStore implements IStateStore<PlaylistListLocalStorageState> {
	constructor(private readonly playlistList: PlaylistListStore) {
		makeObservable(this, {
			state: computedStruct,
		});
	}

	get state(): PlaylistListLocalStorageState {
		return {
			items: this.playlistList.items.map((item) => ({
				id: item.id,
				name: item.name,
			})),
		};
	}
	set state(value: PlaylistListLocalStorageState) {
		this.playlistList.items =
			value.items?.map(
				(item) =>
					new PlaylistListItemStore(
						this.playlistList,
						item.id,
						item.name,
					),
			) ?? [];
	}

	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	validateState(state: unknown): state is PlaylistListLocalStorageState {
		return true; /* TODO: implement */
	}
}

export class PlaylistListStore implements IPlaylistListStore {
	readonly localStorageState: PlaylistListLocalStorageStateStore;
	items: IPlaylistListItemStore[] = [];

	constructor() {
		makeObservable(this, {
			items: observable,
			setItems: actionBound,
			addItem: actionBound,
			removeItem: actionBound,
		});

		this.localStorageState = new PlaylistListLocalStorageStateStore(this);
	}

	createItem(name: string): IPlaylistListItemStore {
		return new PlaylistListItemStore(this, crypto.randomUUID(), name);
	}

	setItems(value: IPlaylistListItemStore[]): void {
		this.items = value;
	}

	async addItem(item: IPlaylistListItemStore): Promise<void> {
		this.items.push(item);
	}

	async removeItem(item: IPlaylistListItemStore): Promise<void> {
		pull(this.items, item);
	}
}
