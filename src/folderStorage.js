const DB_NAME = "frame-gallery-storage";
const STORE_NAME = "folders";
const HANDLE_KEY = "gallery-folder";

function openHandleDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveFolderHandle(handle) {
  const db = await openHandleDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(handle, HANDLE_KEY);
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function getFolderHandle() {
  const db = await openHandleDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(HANDLE_KEY);

    request.onsuccess = () => {
      db.close();
      resolve(request.result || null);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function getPermission(handle, request = false) {
  let permission = await handle.queryPermission({ mode: "readwrite" });

  if (permission !== "granted" && request) {
    permission = await handle.requestPermission({ mode: "readwrite" });
  }

  return permission === "granted";
}

async function getDirectories(root) {
  const data = await root.getDirectoryHandle("data", { create: true });
  const uploads = await data.getDirectoryHandle("uploads", {
    create: true,
  });

  return { data, uploads };
}

async function readGallery(data) {
  try {
    const fileHandle = await data.getFileHandle("gallery.json");
    const file = await fileHandle.getFile();
    const text = await file.text();

    return JSON.parse(text);
  } catch (error) {
    if (error.name !== "NotFoundError") throw error;

    return { categories: [], photos: [] };
  }
}

async function writeGallery(data, gallery) {
  const fileHandle = await data.getFileHandle("gallery.json", {
    create: true,
  });

  const writable = await fileHandle.createWritable();

  await writable.write(JSON.stringify(gallery, null, 2));

  await writable.close();
}

async function getImageURL(uploads, filename) {
  const handle = await uploads.getFileHandle(filename);
  const file = await handle.getFile();

  return URL.createObjectURL(file);
}

export async function connectGalleryFolder() {
  if (!window.showDirectoryPicker) {
    throw new Error(
      "Your browser does not support folder access. Please use the latest Chrome or Edge.",
    );
  }

  const root = await window.showDirectoryPicker({
    id: "frame-gallery",
    mode: "readwrite",
  });

  const allowed = await getPermission(root, true);

  if (!allowed) {
    throw new Error("Permission to access the gallery folder was not granted.");
  }

  await saveFolderHandle(root);
  await getDirectories(root);

  return loadGalleryFromHandle(root);
}

export async function loadSavedGallery() {
  const root = await getFolderHandle();

  if (!root) {
    return null;
  }

  const allowed = await getPermission(root);

  if (!allowed) {
    return { needsPermission: true };
  }

  return loadGalleryFromHandle(root);
}

async function loadGalleryFromHandle(root) {
  const { data, uploads } = await getDirectories(root);
  const gallery = await readGallery(data);

  const photos = await Promise.all(
    gallery.photos.map(async (photo) => {
      try {
        return {
          ...photo,
          url: await getImageURL(uploads, photo.filename),
        };
      } catch {
        return null;
      }
    }),
  );

  return {
    categories: gallery.categories,
    photos: photos.filter(Boolean),
  };
}

async function getCurrentFolder() {
  const root = await getFolderHandle();

  if (!root) {
    throw new Error("Please connect your gallery folder first.");
  }

  const allowed = await getPermission(root, true);

  if (!allowed) {
    throw new Error("Folder permission is required.");
  }

  const directories = await getDirectories(root);
  const gallery = await readGallery(directories.data);

  return { ...directories, gallery };
}

export async function uploadPhotos(files, categoryId = null) {
  const { data, uploads, gallery } = await getCurrentFolder();

  const addedPhotos = [];

  for (const file of files) {
    const extension = file.name.includes(".")
      ? file.name.substring(file.name.lastIndexOf("."))
      : "";

    const filename = `${crypto.randomUUID()}${extension}`;

    const handle = await uploads.getFileHandle(filename, {
      create: true,
    });

    const writable = await handle.createWritable();
    await writable.write(file);
    await writable.close();

    const category = gallery.categories.find((item) => item.id === categoryId);

    const photo = {
      id: crypto.randomUUID(),
      name: file.name,
      filename,
      categoryId,
      category: category?.name || null,
      createdAt: new Date().toISOString(),
    };

    gallery.photos.push(photo);
    addedPhotos.push(photo);
  }

  await writeGallery(data, gallery);

  return addedPhotos;
}

export async function createCategory(name) {
  const { data, gallery } = await getCurrentFolder();

  if (
    gallery.categories.some(
      (category) => category.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error("This category already exists.");
  }

  const category = {
    id: crypto.randomUUID(),
    name,
  };

  gallery.categories.push(category);
  await writeGallery(data, gallery);

  return category;
}

export async function deletePhoto(id) {
  const { data, uploads, gallery } = await getCurrentFolder();

  const photo = gallery.photos.find((item) => item.id === id);

  if (!photo) return;

  try {
    await uploads.removeEntry(photo.filename);
  } catch (error) {
    if (error.name !== "NotFoundError") throw error;
  }

  gallery.photos = gallery.photos.filter((item) => item.id !== id);

  await writeGallery(data, gallery);
}

export async function assignPhotoCategory(photoId, categoryId) {
  const { data, gallery } = await getCurrentFolder();

  const photo = gallery.photos.find((item) => item.id === photoId);

  if (!photo) {
    throw new Error("Photo not found.");
  }

  const category = gallery.categories.find((item) => item.id === categoryId);

  photo.categoryId = categoryId;
  photo.category = category?.name || null;

  await writeGallery(data, gallery);
}
