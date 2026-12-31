import { type Page, expect, test } from '@playwright/test';

import {
	clearEvents,
	currentTime,
	eventTypes,
	events,
	expectEvent,
	open,
	waitForController,
} from './helpers';

// These tests embed the real third-party players, so they need internet
// access and can break when a platform changes its embed or removes a video.
// Run them with `pnpm test:e2e:network`.

test.describe.configure({ timeout: 90_000 });

// Replaces every player response in `value`, however deeply it is nested.
function denyPlayback(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(denyPlayback);
	if (typeof value !== 'object' || value === null) return value;

	const { streamingData, ...rest } = value as Record<string, unknown>;
	const result = Object.fromEntries(
		Object.entries(rest).map(([key, child]) => [key, denyPlayback(child)]),
	);
	return streamingData === undefined
		? result
		: {
				...result,
				playabilityStatus: {
					status: 'LOGIN_REQUIRED',
					reason: 'Sign in to confirm you’re not a bot',
				},
			};
}

// Makes the real YouTube player believe that it has to ask to sign in.
async function requireYouTubeSignIn(page: Page, host: string): Promise<void> {
	// YouTube gets the player response from either of these.
	for (const path of ['player', 'navigation/resolve_url']) {
		await page.route(`${host}/youtubei/v1/${path}?*`, async (route) => {
			const response = await route.fetch();
			await route.fulfill({
				response,
				json: denyPlayback(await response.json()),
			});
		});
	}
}

// Embeds drop commands sent before they are ready, so (like a real host)
// wait for `onLoaded` before driving playback.
async function expectLoaded(page: Page, id: string): Promise<void> {
	await expect
		.poll(async () => (await events(page)).map((e) => e.detail), {
			timeout: 30_000,
		})
		.toContainEqual({ id });
}

async function startMuted(page: Page): Promise<void> {
	await page.evaluate(async () => {
		const { diva } = window.harness;
		if (diva.supports('setMuted')) await diva.setMuted(true);
		await diva.play();
	});
}

async function expectPlaybackControl(page: Page): Promise<void> {
	await startMuted(page);
	await expectEvent(page, 'play', 30_000);
	await expect
		.poll(() => currentTime(page), { timeout: 30_000 })
		.toBeGreaterThan(1);
	await expectEvent(page, 'timeupdate');

	await page.evaluate(() => window.harness.diva.pause());
	await expectEvent(page, 'pause');
	const pausedAt = await currentTime(page);
	await page.waitForTimeout(1500);
	expect(await currentTime(page)).toBeLessThan(pausedAt + 0.5);
}

const playable = [
	['YouTube', 'https://www.youtube.com/watch?v=jNQXAC9IVRw', 'jNQXAC9IVRw'],
	['Niconico', 'https://www.nicovideo.jp/watch/sm9', 'sm9'],
	[
		'SoundCloud',
		'https://soundcloud.com/forss/flickermood',
		'https://soundcloud.com/forss/flickermood',
	],
	[
		'Spotify',
		'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
		'spotify:track:4uLU6hMCjMI75M1A2tKUQC',
	],
] as const;

for (const [type, src, id] of playable) {
	test(`${type}: loads, plays and pauses`, async ({ page }) => {
		await open(page, src);
		await waitForController(page);

		await expectLoaded(page, id);

		await expectPlaybackControl(page);
		expect(await eventTypes(page)).not.toContain('error');
	});
}

test('YouTube: replaces a player whose video was loaded hours ago', async ({
	page,
}) => {
	await open(page, 'https://www.youtube.com/watch?v=jNQXAC9IVRw');
	await waitForController(page);
	await expectLoaded(page, 'jNQXAC9IVRw');
	await expectPlaybackControl(page);
	const pausedAt = await currentTime(page);
	await page.locator('iframe').evaluate((e) => (e.dataset.old = 'true'));
	await clearEvents(page);

	await page.evaluate(() => {
		const now = Date.now;
		Date.now = (): number => now() + 5 * 60 * 60_000;
	});
	await page.evaluate(() => window.harness.diva.play());

	await expectEvent(page, 'play', 30_000);
	await expect(page.locator('iframe')).toHaveCount(1);
	await expect(page.locator('iframe[data-old]')).toHaveCount(0);
	await expect(
		page.locator('iframe[src*="youtube-nocookie.com"]'),
	).toHaveCount(1);
	expect(await currentTime(page)).toBeGreaterThan(pausedAt - 1);
	expect(await page.evaluate(() => window.harness.diva.getMuted())).toBe(
		true,
	);
});

test('YouTube: falls back to youtube.com when playback never starts', async ({
	page,
}) => {
	await open(page, 'https://www.youtube.com/watch?v=jNQXAC9IVRw');
	await waitForController(page);
	await expectLoaded(page, 'jNQXAC9IVRw');

	// Make `play` do nothing on the privacy-enhanced host.
	await page.route('https://www.youtube-nocookie.com/embed/**', (route) =>
		route.fulfill({ contentType: 'text/html', body: '' }),
	);
	await page.locator('iframe').evaluate((e: HTMLIFrameElement) => {
		e.src = 'about:blank';
	});
	await startMuted(page);

	await expect(
		page.locator('iframe[src^="https://www.youtube.com/embed"]'),
	).toHaveCount(1, { timeout: 30_000 });
	await expectEvent(page, 'play', 30_000);
});

test.describe('YouTube asks to sign in', () => {
	// Requests made by a service worker cannot be intercepted.
	test.use({ serviceWorkers: 'block' });

	test('falls back to youtube.com', async ({ page }) => {
		await requireYouTubeSignIn(page, 'https://www.youtube-nocookie.com');
		await open(page, 'https://www.youtube.com/watch?v=jNQXAC9IVRw');
		await waitForController(page);
		await expectLoaded(page, 'jNQXAC9IVRw');

		await startMuted(page);

		await expectEvent(page, 'play', 30_000);
		expect(await eventTypes(page)).toContain('error');
		await expect(
			page.locator('iframe[src^="https://www.youtube.com/embed"]'),
		).toHaveCount(1);
		await expect
			.poll(() => currentTime(page), { timeout: 30_000 })
			.toBeGreaterThan(1);
	});

	test('gives up when youtube.com asks as well', async ({ page }) => {
		await requireYouTubeSignIn(page, 'https://www.youtube-nocookie.com');
		await requireYouTubeSignIn(page, 'https://www.youtube.com');
		await open(page, 'https://www.youtube.com/watch?v=jNQXAC9IVRw');
		await waitForController(page);
		await expectLoaded(page, 'jNQXAC9IVRw');

		await startMuted(page);

		await expectEvent(page, 'playbackfailed', 30_000);
		expect(await eventTypes(page)).not.toContain('play');
	});
});

// Vimeo attaches and reports metadata reliably, but playback in headless
// Chromium is not: `play()` sometimes errors and sometimes never settles.
test('Vimeo: loads and reports metadata', async ({ page }) => {
	await open(page, 'https://vimeo.com/76979871');
	await waitForController(page);

	await expectLoaded(page, '76979871');
	expect(
		await page.evaluate(() => window.harness.diva.getDuration()),
	).toBeGreaterThan(0);
	expect(
		await page.evaluate(() =>
			window.harness.diva.supports('setPlaybackRate'),
		),
	).toBe(true);
});

// Known issue: the legacy Dailymotion SDK (`api.dmcdn.net/all.js`) now logs
// "This integration method is deprecated" and never creates the player
// iframe, so nothing loads or plays.
test.fixme('Dailymotion: loads, plays and pauses', async ({ page }) => {
	await open(page, 'https://www.dailymotion.com/video/x7tgad0');
	await waitForController(page);

	await expect(page.locator('iframe')).toHaveCount(1);
	await expectEvent(page, 'loaded', 30_000);
	await expectPlaybackControl(page);
});

test('switching platforms hands control to the new player', async ({
	page,
}) => {
	await open(page, 'https://www.youtube.com/watch?v=jNQXAC9IVRw');
	await waitForController(page);
	expect(
		await page.evaluate(() =>
			window.harness.diva.supports('setPlaybackRate'),
		),
	).toBe(true);

	await clearEvents(page);

	await page.evaluate(() =>
		window.harness.setSrc('https://www.nicovideo.jp/watch/sm9'),
	);

	// Niconico does not support playback rate, so this flips once the
	// Niconico controller has replaced the YouTube one.
	await expect
		.poll(
			() =>
				page.evaluate(() =>
					window.harness.diva.supports('setPlaybackRate'),
				),
			{ timeout: 30_000 },
		)
		.toBe(false);
	await expect(page.locator('iframe[src*="embed.nicovideo.jp"]')).toHaveCount(
		1,
	);
	await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);

	await expectLoaded(page, 'sm9');
	await expectPlaybackControl(page);
});
