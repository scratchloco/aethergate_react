import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { savedPod } from '../../src/state';
import { PodEditor } from '../../src/ui/setup/SelectPodSheet';
import { color } from '../../src/ui/theme';

/** Pod Manager's editor for a new pod or an existing one (`?id=`). */
export default function PodEditorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [pod] = useState(() => (id ? savedPod(id) : undefined));
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <PodEditor pod={pod} onDone={() => router.back()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.field },
});
