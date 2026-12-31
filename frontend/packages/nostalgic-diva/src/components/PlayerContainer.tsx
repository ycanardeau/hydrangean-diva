import usePreviousDistinct from '@/components/usePreviousDistinct';
import { type ILogger, LogLevel } from '@/controllers/Logger';
import { nullPlayerController } from '@/controllers/NullPlayerController';
import {
	type IPlayerController,
	PlayerController,
	type PlayerOptions,
	type PlayerType,
} from '@/controllers/PlayerController';
import { PlayerControllerImpl } from '@/controllers/PlayerControllerImpl';
import {
	type MutableRefObject,
	type ReactElement,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';

export type YouTubeHost =
	'https://www.youtube-nocookie.com' | 'https://www.youtube.com';

export interface PlayerProps {
	logger: ILogger;
	type: PlayerType;
	onControllerChange: ((value: IPlayerController) => void) | undefined;
	videoId: string;
	options: PlayerOptions | undefined;
	// Used only by `YouTubePlayer`.
	youTubeHost?: YouTubeHost;
}

interface PlayerContainerProps<
	TElement extends HTMLElement,
	TPlayer extends object,
	TController extends PlayerControllerImpl<TPlayer>,
> extends PlayerProps {
	loadScript: (() => Promise<void>) | undefined;
	playerFactory: (element: TElement, videoId: string) => Promise<TPlayer>;
	controllerFactory: new (
		logger: ILogger,
		player: TPlayer,
		options: PlayerOptions | undefined,
	) => TController;
	children: (
		elementRef: MutableRefObject<TElement>,
		videoId: string,
	) => ReactNode;
}

export const PlayerContainer = <
	TElement extends HTMLElement,
	TPlayer extends object,
	TController extends PlayerControllerImpl<TPlayer>,
>({
	logger,
	type,
	loadScript,
	playerFactory,
	onControllerChange,
	videoId,
	options,
	controllerFactory,
	children,
}: PlayerContainerProps<TElement, TPlayer, TController>): ReactElement<
	PlayerContainerProps<TElement, TPlayer, TController>
> => {
	logger.log(LogLevel.Debug, 'PlayerContainer');

	const videoIdRef = useRef(videoId);

	const elementRef = useRef<TElement>(undefined!);

	const [player, setPlayer] = useState<TPlayer>();

	const [controller, _setController] =
		useState<IPlayerController>(nullPlayerController);

	const setController = useCallback(
		(value: IPlayerController): void => {
			_setController(value);

			onControllerChange?.(value);
		},
		[onControllerChange],
	);

	useEffect(() => {
		let cancelled = false;

		void (async (): Promise<void> => {
			await loadScript?.();

			// Creating another player on the same element would break both.
			if (cancelled) {
				return;
			}

			const player = await playerFactory(
				elementRef.current,
				videoIdRef.current,
			);

			if (!cancelled) {
				setPlayer(player);
			}
		})();

		return (): void => {
			cancelled = true;
		};
	}, [loadScript, playerFactory]);

	// Make sure that `options` do not change between re-rendering.
	useEffect(() => {
		if (player === undefined) {
			return;
		}

		const controller = new PlayerController(
			logger,
			type,
			player,
			options,
			controllerFactory,
		);

		void controller
			.attach(videoIdRef.current)
			.then(() => setController(controller));

		return (): void => {
			void controller
				.detach()
				.finally(() => setController(nullPlayerController));
		};
	}, [
		logger,
		type,
		loadScript,
		player,
		options,
		controllerFactory,
		setController,
	]);

	const previousVideoId = usePreviousDistinct(videoId);
	useEffect(() => {
		// If `previousVideoId` is undefined, then it means that the video has already been loaded by either
		// 1. `<audio>`s `src` attribute (e.g. `AudioPlayer`),
		// 2. `<iframe>`'s `src` attribute (e.g. `NiconicoPlayer`, `SoundCloudPlayer` and `VimeoPlayer`), or
		// 3. the `attach` method of the player API (e.g. `YouTubePlayer` and `SpotifyPlayer`).
		if (previousVideoId === undefined) {
			return;
		}

		void controller.loadVideo(videoId);
	}, [previousVideoId, videoId, controller]);

	// Make sure that `videoId` does not change between re-rendering.
	return <>{children(elementRef, videoIdRef.current)}</>;
};
