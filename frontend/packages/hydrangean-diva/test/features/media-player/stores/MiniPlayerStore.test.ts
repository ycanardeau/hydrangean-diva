import { BottomBarStore } from '@/features/media-player/stores/BottomBarStore';
import { MiniPlayerStore } from '@/features/media-player/stores/MiniPlayerStore';
import { PlayQueueStore } from '@/features/media-player/stores/PlayQueueStore';
import { PlayerStore } from '@/features/media-player/stores/PlayerStore';
import { nullPlayerController } from '@aigamo/nostalgic-diva';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let player: PlayerStore;
let playQueue: PlayQueueStore;
let miniPlayer: MiniPlayerStore;

beforeEach(async () => {
	player = new PlayerStore();
	playQueue = new PlayQueueStore();
	miniPlayer = new MiniPlayerStore(
		player,
		playQueue,
		new BottomBarStore(player, playQueue),
	);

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

describe('playbackFailed', () => {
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
		const play = vi.spyOn(nullPlayerController, 'play');
		miniPlayer.onPlaybackFailed();

		await miniPlayer.retry();

		expect(miniPlayer.playbackFailed).toBe(false);
		expect(play).toHaveBeenCalledTimes(1);
	});
});
