import type { IStateStore } from '@/stores/IStateStore';
import { useLocationState } from '@/tanstack-router/useLocationState';
import {
	type AnyRouter,
	Outlet,
	RouterProvider,
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
} from '@tanstack/react-router';
import { makeAutoObservable } from 'mobx';
import type { ReactElement } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

interface ListState {
	filter?: string;
}

class ListStore implements IStateStore<ListState> {
	filter = '';

	constructor() {
		makeAutoObservable(this);
	}

	get state(): ListState {
		return { filter: this.filter || undefined };
	}
	set state(value: ListState) {
		this.filter = value.filter ?? '';
	}

	validateState(state: unknown): state is ListState {
		return typeof state === 'object' && state !== null;
	}

	setFilter(value: string): void {
		this.filter = value;
	}
}

let root: Root;
let store: ListStore;
let finishLoading: () => void;

const createTestRouter = (url: string): AnyRouter => {
	const ListPage = (): ReactElement => {
		useLocationState(store);
		return <p>List</p>;
	};

	const rootRoute = createRootRoute({ component: Outlet });
	const listRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: '/list',
		component: ListPage,
	});
	const slowRoute = createRoute({
		getParentRoute: () => rootRoute,
		path: '/slow',
		loader: () =>
			new Promise<void>((resolve) => {
				finishLoading = resolve;
			}),
		component: () => <p>Slow</p>,
	});

	return createRouter({
		routeTree: rootRoute.addChildren([listRoute, slowRoute]),
		history: createMemoryHistory({ initialEntries: [url] }),
	});
};

const waitForPage = async (text: string): Promise<void> => {
	await vi.waitFor(() => expect(document.body.textContent).toBe(text));
};

// Effects run a little after the page is shown.
const waitForFilter = async (filter: string): Promise<void> => {
	await vi.waitFor(() => expect(store.filter).toBe(filter));
};

const renderAt = async (url: string): Promise<AnyRouter> => {
	const router = createTestRouter(url);
	await router.load();
	root.render(<RouterProvider router={router} />);
	await waitForPage('List');
	return router;
};

beforeEach(() => {
	vi.stubGlobal('scrollTo', vi.fn());
	store = new ListStore();
	document.body.innerHTML = '<div></div>';
	root = createRoot(document.body.firstElementChild!);
});

afterEach(() => {
	root.unmount();
	vi.unstubAllGlobals();
});

test('should read the state from the URL', async () => {
	await renderAt('/list?filter=test');

	await waitForFilter('test');
});

test('should ignore a trailing slash', async () => {
	await renderAt('/list/?filter=test');

	await waitForFilter('test');
});

test('should write the state to the URL', async () => {
	const router = await renderAt('/list');

	store.setFilter('test');

	await vi.waitFor(() =>
		expect(router.state.location.search).toEqual({ filter: 'test' }),
	);
});

test('should follow the URL while staying on the page', async () => {
	const router = await renderAt('/list?filter=test');
	await waitForFilter('test');

	await router.navigate({ to: '/list', search: {} });

	await waitForFilter('');
});

test('should keep the state while leaving the page', async () => {
	const router = await renderAt('/list?filter=test');
	await waitForFilter('test');

	const navigation = router.navigate({ to: '/slow' });
	await vi.waitFor(() =>
		expect(router.state.location.pathname).toBe('/slow'),
	);
	// Let the page render with the new location.
	await new Promise((resolve) => setTimeout(resolve, 50));

	expect(document.body.textContent).toBe('List');
	expect(store.filter).toBe('test');

	finishLoading();
	await navigation;
	await waitForPage('Slow');

	expect(store.filter).toBe('test');
});
