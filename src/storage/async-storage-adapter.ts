import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStudyStorage } from './study-storage';

export const studyStorage = createStudyStorage({
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
});
