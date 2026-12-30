import { SettingsStore } from '@/features/media-player/stores/SettingsStore';
import { beforeEach, describe, expect, it } from 'vitest';

let settings: SettingsStore;

beforeEach(() => {
	settings = new SettingsStore();
});

describe('youTubeCookiesEnabled', () => {
	it('should be disabled and not persisted by default', () => {
		expect(settings.youTubeCookiesEnabled).toBe(false);
		expect(settings.localStorageState.state).toEqual({});
	});

	it('should survive a round trip through localStorage', () => {
		settings.setYouTubeCookiesEnabled(true);
		const state: unknown = JSON.parse(
			JSON.stringify(settings.localStorageState.state),
		);

		const restored = new SettingsStore();
		if (!restored.localStorageState.validateState(state)) {
			throw new Error('invalid state');
		}
		restored.localStorageState.state = state;

		expect(restored.youTubeCookiesEnabled).toBe(true);
	});

	it('should accept a state saved before the setting existed', () => {
		const state = { youTubeApiKey: 'key' };

		expect(settings.localStorageState.validateState(state)).toBe(true);
		settings.localStorageState.state = state;

		expect(settings.youTubeApiKey).toBe('key');
		expect(settings.youTubeCookiesEnabled).toBe(false);
	});
});
