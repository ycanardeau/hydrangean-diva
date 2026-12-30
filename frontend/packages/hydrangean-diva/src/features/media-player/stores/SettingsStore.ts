import type { ISettingsStore } from '@/features/media-player/interfaces/ISettingsStore';
import { getOrAddSchema } from '@/shared/stores/getOrAddSchema';
import type { IStateStore } from '@aigamo/route-sphere';
import type { JSONSchemaType } from 'ajv';
import {
	actionBound,
	computed,
	computedStruct,
	makeObservable,
	observable,
} from 'mobx';

interface SettingsLocalStorageState {
	youTubeApiKey?: string;
	youTubeCookiesEnabled?: boolean;
}

export const SettingsLocalStorageStateSchema: JSONSchemaType<SettingsLocalStorageState> =
	{
		type: 'object',
		properties: {
			youTubeApiKey: {
				type: 'string',
				nullable: true,
			},
			youTubeCookiesEnabled: {
				type: 'boolean',
				nullable: true,
			},
		},
	};

class SettingsLocalStorageStateStore implements IStateStore<SettingsLocalStorageState> {
	constructor(private readonly settings: SettingsStore) {
		makeObservable(this, {
			state: computedStruct,
		});
	}

	get state(): SettingsLocalStorageState {
		return {
			youTubeApiKey: this.settings.youTubeApiKey || undefined,
			youTubeCookiesEnabled:
				this.settings.youTubeCookiesEnabled || undefined,
		};
	}
	set state(value: SettingsLocalStorageState) {
		this.settings.youTubeApiKey = value.youTubeApiKey ?? '';
		this.settings.youTubeCookiesEnabled =
			value.youTubeCookiesEnabled ?? false;
	}

	validateState(state: unknown): state is SettingsLocalStorageState {
		return getOrAddSchema(
			SettingsLocalStorageStateSchema,
			'SettingsLocalStorageState',
		)(state);
	}
}

export class SettingsStore implements ISettingsStore {
	readonly localStorageState: SettingsLocalStorageStateStore;
	youTubeApiKey = '';
	// Whether to embed YouTube videos from youtube.com from the beginning,
	// rather than only when youtube-nocookie.com fails to play them.
	youTubeCookiesEnabled = false;

	constructor() {
		makeObservable(this, {
			youTubeApiKey: observable,
			youTubeCookiesEnabled: observable,
			hasYouTubeApiKey: computed,
			setYouTubeApiKey: actionBound,
			setYouTubeCookiesEnabled: actionBound,
		});

		this.localStorageState = new SettingsLocalStorageStateStore(this);
	}

	get hasYouTubeApiKey(): boolean {
		return this.youTubeApiKey.length > 0;
	}

	setYouTubeApiKey(value: string): void {
		this.youTubeApiKey = value.trim();
	}

	setYouTubeCookiesEnabled(value: boolean): void {
		this.youTubeCookiesEnabled = value;
	}
}
