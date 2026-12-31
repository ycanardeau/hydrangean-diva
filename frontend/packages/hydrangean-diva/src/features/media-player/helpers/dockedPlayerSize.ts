import { bottomBarHeight } from '@/features/media-player/helpers/bottomBarHeight';
import { headerHeight } from '@/features/media-player/helpers/headerHeight';
import { miniPlayerSize } from '@/features/media-player/helpers/miniPlayerSize';

/** How thick the button that hides or shows the video is. Next to the video, as nothing may cover it. */
export const videoToggleSize = '28px';

/** How tall the video and its button are above the page on a phone. Leaves most of the screen to the page. */
export const dockedPlayerHeight = `calc(min(56.25vw, 40vh) + ${videoToggleSize})`;

/** How wide the video and its button are next to the page on a phone in landscape. */
export const dockedPlayerWidth = `calc(min(400px, 45vw) + ${videoToggleSize})`;

/** How tall the video is next to the page. Keeps it clear of the bottom bar. */
export const dockedPlayerBesideHeight = `min(${miniPlayerSize.height}px, 100dvh - ${headerHeight + bottomBarHeight}px)`;
