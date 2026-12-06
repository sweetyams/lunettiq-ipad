export type Verdict = 'loved' | 'liked' | 'unsure' | 'rejected';

/** What a photo is for: the two angles the styled portrait needs, or a free shot of the moment. */
export type Pose = 'front' | 'angle' | 'moment';

export interface SessionPhoto {
  pose?: Pose;
  id: string;
  localUri: string;
  thumbnailUri: string;
  r2Key: string | null; // null until uploaded
  productId: string | null;
  productName: string | null;
  verdict: Verdict | null;
  notes: string;
  clientVisible: boolean;
  capturedAt: number;
  uploadStatus: 'pending' | 'uploading' | 'uploaded' | 'failed';
  isShortlisted: boolean; // true if hold created for this photo's product
  holdId?: string; // protection ID if hold created
}

export interface FittingState {
  isActive: boolean;
  consentStatus: 'pending' | 'granted' | 'declined' | null;
  consentCapturedAt: number | null;
  photos: SessionPhoto[];
  selectedPhotoIds: string[]; // for compare view
  maxPhotos: number;
}

export interface FittingActions {
  /** Opens the camera for a visit: keeps that visit's photos and consent, starts fresh for another visit. */
  startFitting: (visitKey?: string | null) => void;
  endFitting: () => void;
  setConsent: (granted: boolean) => void;
  /** Back to not asked: the consent question shows again before the next photo. */
  resetConsent: () => void;
  addPhoto: (photo: SessionPhoto) => void;
  removePhoto: (id: string) => void;
  updatePhoto: (id: string, updates: Partial<SessionPhoto>) => void;
  setVerdict: (photoId: string, verdict: Verdict) => void;
  linkProduct: (photoId: string, productId: string, productName: string) => void;
  toggleSelectForCompare: (photoId: string) => void;
  clearSelection: () => void;
  reset: () => void;
}