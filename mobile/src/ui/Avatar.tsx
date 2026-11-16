import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from './FontText';
import { profilePhotoUri } from '@/platform/files';
import { Icon } from './Icon';
import { useTheme } from './theme';

/** Profile photo, or the name's first letter (a user icon without a name). Falls back if the file is gone. */
export function Avatar({ photoFile, name, size = 48 }: { photoFile: string | null; name: string | null; size?: number }) {
  const theme = useTheme();
  const uri = profilePhotoUri(photoFile);
  const [failed, setFailed] = useState<string | null>(null);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (uri && failed !== uri) {
    return (
      <Image
        source={{ uri }}
        style={[round, { backgroundColor: theme.border }]}
        onError={() => setFailed(uri)}
        accessibilityIgnoresInvertColors
      />
    );
  }
  const initial = name?.trim().charAt(0).toUpperCase();
  return (
    <View style={[round, styles.center, { backgroundColor: theme.primaryMuted, borderColor: theme.primary }]}>
      {initial ? (
        <Text style={{ fontSize: size * 0.45, color: theme.primaryText, fontWeight: '800' }}>{initial}</Text>
      ) : (
        <Icon name="user" size={size * 0.5} color={theme.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
