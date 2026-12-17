import type { IPlaylistListItemStore } from '@/features/media-player/interfaces/IPlaylistListItemStore';
import type { IPlaylistListStore } from '@/features/media-player/interfaces/IPlaylistListStore';
import { actionBound, makeObservable, observable } from 'mobx';

export class PlaylistListItemStore implements IPlaylistListItemStore {
	id: string;
	name: string;

	constructor(
		private readonly playlistList: IPlaylistListStore,
		id: string,
		name: string,
	) {
		makeObservable(this, {
			id: observable,
			name: observable,
			rename: actionBound,
			remove: actionBound,
		});

		this.id = id;
		this.name = name;
	}

	async rename(name: string): Promise<void> {
		this.name = name;
	}

	remove(): Promise<void> {
		return this.playlistList.removeItem(this);
	}
}
