import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { captureRef } from 'react-native-view-shot';

export function getCachedCardImageUri(hanziId: string, isDark: boolean): string {
  const suffix = isDark ? 'dark' : 'light';
  const file = new File(Paths.cache, `hanzi-card-${hanziId}-${suffix}.png`);
  return file.uri;
}

export async function captureCardSnapshot(
  viewRef: RefObject<ComponentRef<typeof View> | null>,
  hanziId: string,
  isDark: boolean
): Promise<string | null> {
  if (!viewRef.current) return null;

  try {
    const tempUri = await captureRef(viewRef, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
      width: 1200,
      height: 600,
    });

    const suffix = isDark ? 'dark' : 'light';
    const dest = new File(Paths.cache, `hanzi-card-${hanziId}-${suffix}.png`);
    if (dest.exists) {
      dest.delete();
    }
    const source = new File(tempUri);
    source.move(dest);
    return dest.uri;
  } catch {
    return null;
  }
}
