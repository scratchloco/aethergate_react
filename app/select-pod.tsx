import { router } from 'expo-router';
import { useState } from 'react';

import { startFromPod } from '../src/state';
import { SelectPodSheet } from '../src/ui/setup/SelectPodSheet';

/** Quickstart from Pod: picking a pod starts the game and goes on to the table. */
export default function SelectPodScreen() {
  const [error, setError] = useState<string>();
  return (
    <SelectPodSheet
      error={error}
      onClose={() => router.back()}
      onPick={(pod) => {
        const problem = startFromPod(pod.id);
        if (problem) setError(problem);
        else router.replace('/play');
      }}
    />
  );
}
