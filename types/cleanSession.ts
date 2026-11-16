import type { Area } from "./analysis";

/** A cleanup session saved on this device. Photo URIs point to durable storage. */
export type CleanSession = {
	id: string;
	createdAt: string;
	area: Area;
	beforePhotoUri: string;
	afterPhotoUri: string;
	completedStepTitles: string[];
	totalSteps: number;
	elapsedSeconds: number;
};
