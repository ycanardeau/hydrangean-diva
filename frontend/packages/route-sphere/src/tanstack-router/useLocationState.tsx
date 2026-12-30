import type { IStateAccessor } from '@/components/IStateAccessor';
import type { IStateCodec } from '@/components/IStateCodec';
import type { IStateHandlerOptions } from '@/components/IStateHandlerOptions';
import { useStateHandler } from '@/components/useStateHandler';
import type { IStateStore } from '@/stores/IStateStore';
import { useLocation, useMatch, useNavigate } from '@tanstack/react-router';
import { parse } from 'qs';
import { useCallback, useMemo } from 'react';

const trimTrailingSlashes = (pathname: string): string =>
	pathname.replace(/\/+$/, '') || '/';

// TanStack Router moves the location to the next URL as soon as a navigation
// starts, but keeps rendering the current route until the next one is ready.
// Reading the location in that window would hand a page that is about to
// unmount the next page's (empty) search params, so it would reset its filters
// and briefly show unfiltered results. Only read locations that belong to the
// route this component is rendered in.
const useLocationStateDeserializer = (): (() => unknown) => {
	const location = useLocation();
	const matchPathname = useMatch({
		strict: false,
		select: (match) => match.pathname,
	});

	// Pass `location` as deps instead of `location.searchStr`.
	return useCallback(
		(): unknown =>
			trimTrailingSlashes(location.pathname) ===
			trimTrailingSlashes(matchPathname)
				? parse(location.searchStr.slice(1))
				: undefined,
		[location, matchPathname],
	);
};

const useLocationStateSerializer = <TState,>(): ((state: TState) => void) => {
	const navigate = useNavigate();

	return useCallback(
		async (state: TState): Promise<void> => {
			await navigate({ search: state as any /* FIXME */ });
		},
		[navigate],
	);
};

const useLocationStateCodec = <TState,>(): IStateCodec<TState> => {
	const deserializer = useLocationStateDeserializer();
	const serializer = useLocationStateSerializer();
	const codec = useMemo(
		(): IStateCodec<TState> => ({
			deserialize: deserializer,
			serialize: serializer,
		}),
		[deserializer, serializer],
	);
	return codec;
};

const useLocationStateHandler = <TState,>(
	validator: (state: unknown) => state is TState,
	accessor: IStateAccessor<TState>,
	options: IStateHandlerOptions<TState>,
): void => {
	const codec = useLocationStateCodec();
	useStateHandler(codec, validator, accessor, options);
};

const useLocationStateGetter = <TState,>(
	store: IStateStore<TState>,
): (() => TState) => {
	return useCallback(() => store.state, [store]);
};

const useLocationStateSetter = <TState,>(
	store: IStateStore<TState>,
): ((state: TState) => void) => {
	return useCallback(
		(state: TState) => {
			store.state = state;
		},
		[store],
	);
};

const useLocationStateAccessor = <TState,>(
	store: IStateStore<TState>,
): IStateAccessor<TState> => {
	const getter = useLocationStateGetter(store);
	const setter = useLocationStateSetter(store);
	const accessor = useMemo(
		(): IStateAccessor<TState> => ({ get: getter, set: setter }),
		[getter, setter],
	);
	return accessor;
};

/**
 * Keeps a store in sync with the search params of the current route, but
 * ignores the location while a navigation to another route is in progress.
 */
export const useLocationState = <TState,>(store: IStateStore<TState>): void => {
	const accessor = useLocationStateAccessor(store);
	const validateState = useCallback(
		(state: unknown): state is TState =>
			state !== undefined && store.validateState(state),
		[store],
	);
	const options = useMemo(
		() => ({
			onStateRestore: store.onStateRestore,
			onStateChange: store.onStateChange,
			onStateSave: store.onStateSave,
		}),
		[store],
	);
	useLocationStateHandler(validateState, accessor, options);
};
