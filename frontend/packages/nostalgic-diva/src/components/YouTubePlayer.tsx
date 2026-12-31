import {
	PlayerContainer,
	type PlayerProps,
	type YouTubeHost,
} from '@/components/PlayerContainer';
import { type ILogger, LogLevel } from '@/controllers/Logger';
import type { PlayerOptions } from '@/controllers/PlayerController';
import {
	YouTubePlayerController,
	type YouTubeRecovery,
	type YouTubeResumeState,
} from '@/controllers/YouTubePlayerController';
import { ensureScriptLoaded } from '@/controllers/ensureScriptLoaded';
import {
	type MutableRefObject,
	type ReactElement,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

const privacyEnhancedHost: YouTubeHost = 'https://www.youtube-nocookie.com';
const fallbackHost: YouTubeHost = 'https://www.youtube.com';

// More than one player may be waiting for the API at the same time.
function loadYouTubeApi(logger: ILogger): Promise<void> {
	return new Promise((resolve, reject) => {
		if (window.YT?.Player !== undefined) {
			resolve();
			return;
		}

		// https://stackoverflow.com/a/18154942.
		const previousCallback = window.onYouTubeIframeAPIReady;
		window.onYouTubeIframeAPIReady = (): void => {
			previousCallback?.();
			logger.log(LogLevel.Debug, 'YouTube iframe API ready');
			resolve();
		};

		ensureScriptLoaded('https://www.youtube.com/iframe_api', logger).catch(
			reject,
		);
	});
}

interface YouTubePlayerInstanceProps extends PlayerProps {
	host: YouTubeHost;
	recovery: YouTubeRecovery;
	controllerRef: MutableRefObject<YouTubePlayerController | undefined>;
}

// Never changes its host. To replace the player, change its `key` instead.
const YouTubePlayerInstance = ({
	host,
	recovery,
	controllerRef,
	...props
}: YouTubePlayerInstanceProps): ReactElement => {
	const { logger } = props;

	const playerRef = useRef<YT.Player>();

	const loadScript = useCallback(
		(): Promise<void> => loadYouTubeApi(logger),
		[logger],
	);

	const playerFactory = useCallback(
		(element: HTMLDivElement): Promise<YT.Player> => {
			const player = new YT.Player(element, {
				host: host,
				width: '100%',
				height: '100%',
			});
			playerRef.current = player;
			return Promise.resolve(player);
		},
		[host],
	);

	const controllerFactory = useMemo(
		() =>
			class extends YouTubePlayerController {
				constructor(
					logger: ILogger,
					player: YT.Player,
					options: PlayerOptions | undefined,
				) {
					super(logger, player, options, recovery);

					controllerRef.current = this;
				}
			},
		[recovery, controllerRef],
	);

	useEffect(() => {
		return (): void => {
			playerRef.current?.destroy();
			playerRef.current = undefined;
		};
	}, []);

	return (
		<PlayerContainer
			{...props}
			loadScript={loadScript}
			playerFactory={playerFactory}
			controllerFactory={controllerFactory}
		>
			{(elementRef): ReactElement => (
				<div style={{ width: '100%', height: '100%' }}>
					<div ref={elementRef} />
				</div>
			)}
		</PlayerContainer>
	);
};

interface Instance {
	key: number;
	host: YouTubeHost;
	resumeState: YouTubeResumeState | undefined;
	// The `videoId` prop at the time the previous player was given up.
	videoId: string;
}

const YouTubePlayer = memo(
	({
		youTubeHost = privacyEnhancedHost,
		...props
	}: PlayerProps): ReactElement => {
		const { logger, videoId } = props;

		logger.log(LogLevel.Debug, 'YouTubePlayer');

		const [instance, setInstance] = useState<Instance>({
			key: 0,
			host: youTubeHost,
			resumeState: undefined,
			videoId: videoId,
		});

		const controllerRef = useRef<YouTubePlayerController>();

		const videoIdRef = useRef(videoId);
		videoIdRef.current = videoId;

		const youTubeHostRef = useRef(youTubeHost);
		youTubeHostRef.current = youTubeHost;

		// Whether the player has already been replaced because of a failure.
		const replacedRef = useRef(false);

		// Whether every host has failed.
		const exhaustedRef = useRef(false);

		const replace = useCallback(
			(
				host: YouTubeHost,
				resumeState: YouTubeResumeState | undefined,
			): void => {
				logger.log(LogLevel.Debug, 'Replacing YouTube player', host);

				controllerRef.current = undefined;

				setInstance(({ key }) => ({
					key: key + 1,
					host: host,
					resumeState: resumeState,
					videoId: videoIdRef.current,
				}));
			},
			[logger],
		);

		const recovery = useMemo(
			(): YouTubeRecovery => ({
				// If another video has been requested in the meantime, then let
				// `PlayerContainer` load it from scratch.
				resumeState:
					instance.videoId === videoIdRef.current
						? instance.resumeState
						: undefined,
				onStale: (state): void => {
					// The fallback host didn't help, so there is no reason to
					// keep using it for the next video.
					const host =
						exhaustedRef.current && state.mode === 'load'
							? youTubeHostRef.current
							: instance.host;

					replacedRef.current = false;
					exhaustedRef.current = false;
					replace(host, state);
				},
				onFailure: (state): boolean => {
					if (!replacedRef.current) {
						replacedRef.current = true;
						replace(instance.host, state);
						return true;
					}

					if (instance.host !== fallbackHost) {
						replace(fallbackHost, state);
						return true;
					}

					replacedRef.current = false;
					exhaustedRef.current = true;
					return false;
				},
				onStable: (): void => {
					replacedRef.current = false;
					exhaustedRef.current = false;
				},
			}),
			[instance, replace],
		);

		const previousYouTubeHostRef = useRef(youTubeHost);
		useEffect(() => {
			if (previousYouTubeHostRef.current === youTubeHost) {
				return;
			}

			previousYouTubeHostRef.current = youTubeHost;
			replacedRef.current = false;
			exhaustedRef.current = false;
			replace(youTubeHost, controllerRef.current?.createResumeState());
		}, [youTubeHost, replace]);

		// A failure of one video says nothing about the next one.
		useEffect(() => {
			replacedRef.current = false;
		}, [videoId]);

		return (
			<YouTubePlayerInstance
				{...props}
				key={instance.key}
				host={instance.host}
				recovery={recovery}
				controllerRef={controllerRef}
			/>
		);
	},
);

export default YouTubePlayer;
