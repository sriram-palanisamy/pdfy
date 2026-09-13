export type RootStackParamList = {
  Home: undefined;
  Viewer: { filePath: string; fileName: string };
  Unlock: undefined;
  Merge: undefined;
  Split: undefined;
  Protect: undefined;
  ImagesToPDF: undefined;
  Organize: undefined;
  Optimize: undefined;
};

export interface PickedFile {
  uri: string;
  name: string;
  size?: number;
  type?: string;
}
