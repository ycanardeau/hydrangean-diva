export interface ISettingsStore {
	readonly youTubeApiKey: string;
	readonly hasYouTubeApiKey: boolean;
	readonly youTubeCookiesEnabled: boolean;
	setYouTubeApiKey(value: string): void;
	setYouTubeCookiesEnabled(value: boolean): void;
}
