import { BottomBarStore } from '@/features/media-player/stores/BottomBarStore';
import { MiniPlayerStore } from '@/features/media-player/stores/MiniPlayerStore';
import { PlayQueueStore } from '@/features/media-player/stores/PlayQueueStore';
import { PlayerStore } from '@/features/media-player/stores/PlayerStore';
import {
	type IPlayerController,
	nullPlayerController,
} from '@aigamo/nostalgic-diva';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let player: PlayerStore;
let playQueue: PlayQueueStore;
let bottomBar: BottomBarStore;
let miniPlayer: MiniPlayerStore;
let play: ReturnType<typeof vi.fn>;
let pause: ReturnType<typeof vi.fn>;

beforeEach(() => {
	player = new PlayerStore();
	playQueue = new PlayQueueStore();
	bottomBar = new BottomBarStore(player, playQueue);
	miniPlayer = new MiniPlayerStore(player, playQueue, bottomBar);

	// The video has to be in sight before it plays, and stopped before it is hidden.
	play = vi.fn(async () => {
		expect(player.isVideoHidden).toBe(false);
	});
	pause = vi.fn(async () => {
		expect(player.isVideoHidden).toBe(false);
	});
	player.onControllerChange({
		...nullPlayerController,
		play: play,
		pause: pause,
	} as unknown as IPlayerController);
});

describe('hideVideo', () => {
	it('should pause a playing video first', async () => {
		miniPlayer.onPlay();

		await miniPlayer.hideVideo();

		expect(pause).toHaveBeenCalledOnce();
		expect(player.isVideoHidden).toBe(true);
	});

	it('should not pause a stopped video', async () => {
		await miniPlayer.hideVideo();

		expect(pause).not.toHaveBeenCalled();
		expect(player.isVideoHidden).toBe(true);
	});
});

describe('a hidden video', () => {
	beforeEach(() => miniPlayer.hideVideo());

	it('should play once shown', async () => {
		await miniPlayer.showVideo();

		expect(play).toHaveBeenCalledOnce();
		expect(player.isVideoHidden).toBe(false);
	});

	it('should be shown to play from the bottom bar', async () => {
		await bottomBar.play();

		expect(play).toHaveBeenCalledOnce();
		expect(player.isVideoHidden).toBe(false);
	});

	it('should be shown to play another video', async () => {
		playQueue.interact();

		await miniPlayer.onLoaded();

		expect(play).toHaveBeenCalledOnce();
		expect(player.isVideoHidden).toBe(false);
	});

	it('should be shown if it plays anyway', () => {
		miniPlayer.onPlay();

		expect(player.isVideoHidden).toBe(false);
	});
});

describe('playbackFailed', () => {
	beforeEach(async () => {
		await playQueue.addItems(
			['video000001', 'video000002'].map((videoId) =>
				playQueue.createItemFromDto({
					url: `https://www.youtube.com/watch?v=${videoId}`,
					type: 'YouTube',
					videoId: videoId,
					title: videoId,
				}),
			),
		);
		playQueue.setCurrentItem(playQueue.items[0]);
	});

	it('should be set, and stop playing, when playback fails', () => {
		miniPlayer.onPlay();
		expect(miniPlayer.playbackFailed).toBe(false);

		miniPlayer.onPlaybackFailed();

		expect(miniPlayer.playbackFailed).toBe(true);
		expect(player.playing).toBe(false);
	});

	it('should be cleared when playback starts', () => {
		miniPlayer.onPlaybackFailed();
		miniPlayer.onPlay();

		expect(miniPlayer.playbackFailed).toBe(false);
	});

	it('should be cleared when moving to another item', async () => {
		miniPlayer.onPlaybackFailed();
		await playQueue.next();

		expect(miniPlayer.playbackFailed).toBe(false);
	});

	it('should be cleared, and play, on retry', async () => {
		miniPlayer.onPlaybackFailed();

		await miniPlayer.retry();

		expect(miniPlayer.playbackFailed).toBe(false);
		expect(play).toHaveBeenCalledTimes(1);
	});
});
