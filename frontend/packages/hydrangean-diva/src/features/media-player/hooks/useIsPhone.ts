import { useIsWithinBreakpoints } from '@elastic/eui';
import { useSyncExternalStore } from 'react';

const landscapePhoneQuery = '(orientation: landscape) and (max-height: 500px)';

function subscribe(callback: () => void): () => void {
	const mediaQueryList = window.matchMedia(landscapePhoneQuery);
	mediaQueryList.addEventListener('change', callback);
	return () => mediaQueryList.removeEventListener('change', callback);
}

/** Whether the screen is too low to have the video above something else. */
export function useIsLandscapePhone(): boolean {
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(landscapePhoneQuery).matches,
	);
}

/** Whether the screen is too small for the video to be over a corner of the page. */
export function useIsPhone(): boolean {
	const isNarrow = useIsWithinBreakpoints(['xs', 's']);
	const isLandscapePhone = useIsLandscapePhone();
	return isNarrow || isLandscapePhone;
}
