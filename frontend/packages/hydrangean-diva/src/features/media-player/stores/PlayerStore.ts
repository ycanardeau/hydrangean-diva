import type { IPlayerStore } from '@/features/media-player/interfaces/IPlayerStore';
import {
	type IPlayerController,
	type TimeEvent,
	nullPlayerController,
} from '@aigamo/nostalgic-diva';
import { actionBound, makeObservable, observable } from 'mobx';

export class PlayerStore implements IPlayerStore {
	controller: IPlayerController = nullPlayerController;
	playing = false;
	percent = 0;
	seeking = false;
	seconds = 0;
	isVideoHidden = false;

	constructor() {
		makeObservable(this, {
			controller: observable,
			playing: observable,
			percent: observable,
			seeking: observable,
			seconds: observable,
			isVideoHidden: observable,
			setPlaying: actionBound,
			setPercent: actionBound,
			setSeeking: actionBound,
			setIsVideoHidden: actionBound,
			onControllerChange: actionBound,
			onPlay: actionBound,
			onPause: actionBound,
			onEnded: actionBound,
			onPlaybackFailed: actionBound,
			onTimeUpdate: actionBound,
		});
	}

	setPlaying(value: boolean): void {
		this.playing = value;
	}

	setPercent(value: number): void {
		this.percent = value;
	}

	setSeeking(value: boolean): void {
		this.seeking = value;
	}

	setIsVideoHidden(value: boolean): void {
		this.isVideoHidden = value;
	}

	onControllerChange(value: IPlayerController): void {
		this.controller = value;
	}

	onPlay(): void {
		this.playing = true;
		this.isVideoHidden = false;
	}

	onPause(): void {
		this.playing = false;
	}

	onEnded(): void {
		this.playing = false;
	}

	onPlaybackFailed(): void {
		this.playing = false;
	}

	onTimeUpdate({ percent, seconds }: TimeEvent): void {
		if (seconds !== undefined) {
			this.seconds = seconds;
		}

		if (percent !== undefined) {
			if (!this.seeking) {
				this.percent = percent;
			}
		}

		// TODO
	}
}
