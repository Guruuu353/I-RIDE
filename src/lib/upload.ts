import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';
import { notify, myId } from './notify';

export const isVideo = (u: string) => /\.(mp4|webm|mov)$/i.test(u);
export async function put(uri: string, type: string): Promise<string | null> {
  try {
    const path = `${await myId()}/${Date.now()}.${type.split('/')[1].replace('quicktime', 'mov')}`;
    const bytes = await (await fetch(uri)).arrayBuffer();
    const limit = type.startsWith('video') ? 50 : 5;
    if (bytes.byteLength > limit * 1048576) { notify(`That file is over ${limit} MB. Use a shorter clip or smaller photo.`); return null; }
    const { error } = await supabase.storage.from('media').upload(path, bytes, { contentType: type });
    if (error) throw error;
    return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
  } catch (e: any) { notify(e.message); return null; }
}
// Choose from the gallery, or open the camera, then upload.
export async function uploadPhoto(video = false, camera = false, videoOnly = false): Promise<string | null> {
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) { notify('Allow camera access first.'); return null; }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: videoOnly ? ['videos'] : video ? ['images', 'videos'] : ['images'], quality: 0.6, videoMaxDuration: 20 };
  const r = await (camera ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  if (r.canceled) return null;
  const a = r.assets[0];
  return put(a.uri, a.mimeType ?? (a.type === 'video' ? 'video/mp4' : 'image/jpeg'));
}
