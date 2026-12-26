import { useCallback, useEffect, useState } from "react";
import {
  PROFILE_PHOTO_EVENT,
  compressProfileImageToDataUrl,
  estimateDataUrlSizeKb,
  getProfilePhotoStorageKey,
  loadStoredProfilePhoto,
  removeStoredProfilePhoto,
  saveStoredProfilePhoto,
} from "@/lib/media/images";

export function useProfilePhoto(userId?: string | null) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(() =>
    loadStoredProfilePhoto(userId),
  );

  useEffect(() => {
    setPhotoUrl(loadStoredProfilePhoto(userId));

    const handleLocalUpdate = () => {
      setPhotoUrl(loadStoredProfilePhoto(userId));
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === getProfilePhotoStorageKey(userId)) {
        setPhotoUrl(loadStoredProfilePhoto(userId));
      }
    };

    window.addEventListener(PROFILE_PHOTO_EVENT, handleLocalUpdate);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(PROFILE_PHOTO_EVENT, handleLocalUpdate);
      window.removeEventListener("storage", handleStorage);
    };
  }, [userId]);

  const uploadPhoto = useCallback(
    async (file: File): Promise<{ dataUrl: string; sizeKb: number }> => {
      const dataUrl = await compressProfileImageToDataUrl(file);
      saveStoredProfilePhoto(dataUrl, userId);
      setPhotoUrl(dataUrl);
      return { dataUrl, sizeKb: estimateDataUrlSizeKb(dataUrl) };
    },
    [userId],
  );

  const removePhoto = useCallback(() => {
    removeStoredProfilePhoto(userId);
    setPhotoUrl(null);
  }, [userId]);

  return {
    photoUrl,
    sizeKb: photoUrl ? estimateDataUrlSizeKb(photoUrl) : null,
    uploadPhoto,
    removePhoto,
  };
}
