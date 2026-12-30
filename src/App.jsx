import { useEffect, useMemo, useRef, useState } from "react";

import {
  Aperture,
  Images,
  ImagePlus,
  Plus,
  Search,
  Sun,
  Moon,
  Folder,
  FolderInput,
  Check,
  X,
  Trash2,
  LayoutGrid,
  Upload,
  HardDrive,
  MoreHorizontal,
} from "lucide-react";

import {
  connectGalleryFolder,
  loadSavedGallery,
  createCategory,
  uploadPhotos,
  deletePhoto as deletePhotoStorage,
  assignPhotoCategory,
} from "./folderStorage";

export default function App() {
  const [photos, setPhotos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState("All Photos");

  const [search, setSearch] = useState("");
  const [theme, setTheme] = useState(
    () => localStorage.getItem("frame-theme") || "light",
  );

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(false);

  const [error, setError] = useState("");
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [openCategoryMenu, setOpenCategoryMenu] = useState(null);

  const fileInputRef = useRef(null);

  const isDark = theme === "dark";

  // --------------------------------------------------
  // LOAD GALLERY
  // --------------------------------------------------

  async function loadGallery() {
    try {
      const result = await loadSavedGallery();

      if (!result) {
        setConnected(false);
        setPhotos([]);
        setCategories([]);
        return;
      }

      if (result.needsPermission) {
        setNeedsPermission(true);
        setConnected(false);
        return;
      }

      setPhotos(result.photos || []);
      setCategories(result.categories || []);
      setConnected(true);
      setNeedsPermission(false);
      setError("");
    } catch (err) {
      console.error(err);
      setError("Unable to load your gallery.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGallery();
  }, []);

  // --------------------------------------------------
  // THEME
  // --------------------------------------------------

  useEffect(() => {
    localStorage.setItem("frame-theme", theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }

  // --------------------------------------------------
  // CONNECT FOLDER
  // --------------------------------------------------

  async function handleConnectFolder() {
    setLoading(true);
    setError("");

    try {
      const result = await connectGalleryFolder();

      if (result) {
        setPhotos(result.photos || []);
        setCategories(result.categories || []);
        setConnected(true);
        setNeedsPermission(false);
      } else {
        await loadGallery();
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error(err);
        setError("Could not connect to the selected folder.");
      }
    } finally {
      setLoading(false);
    }
  }

  // --------------------------------------------------
  // UPLOAD PHOTOS
  // --------------------------------------------------

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  async function handleUpload(event) {
    const files = Array.from(event.target.files || []).filter((file) =>
      file.type.startsWith("image/"),
    );

    if (!files.length) {
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);
      setError("");

      const selectedCategory =
        activeCategory === "All Photos" ? null : activeCategory;

      await uploadPhotos(files, selectedCategory);
      await loadGallery();
    } catch (err) {
      console.error(err);
      setError("Unable to upload photos. Please try again.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  // --------------------------------------------------
  // CATEGORIES
  // --------------------------------------------------

  async function handleAddCategory(event) {
    event.preventDefault();

    const name = newCategory.trim();

    if (!name) return;

    const alreadyExists = categories.some(
      (category) => category.name.toLowerCase() === name.toLowerCase(),
    );

    if (alreadyExists) {
      setError("This category already exists.");
      return;
    }

    try {
      const category = await createCategory(name);

      if (category) {
        setCategories((current) => [...current, category]);
        setActiveCategory(category.id);
      } else {
        await loadGallery();
      }

      setNewCategory("");
      setShowCategoryModal(false);
      setError("");
    } catch (err) {
      console.error(err);
      setError("Unable to create category.");
    }
  }

  async function handleAssignCategory(photoId, categoryId) {
    try {
      await assignPhotoCategory(photoId, categoryId);

      setPhotos((current) =>
        current.map((photo) => {
          if (photo.id !== photoId) return photo;

          const category = categories.find((item) => item.id === categoryId);

          return {
            ...photo,
            categoryId: categoryId || null,
            category: category?.name || null,
          };
        }),
      );

      setOpenCategoryMenu(null);
    } catch (err) {
      console.error(err);
      setError("Unable to update photo category.");
    }
  }

  // --------------------------------------------------
  // DELETE PHOTO
  // --------------------------------------------------

  async function handleDeletePhoto(photo) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${photo.name || "this photo"}"?`,
    );

    if (!confirmed) return;

    try {
      await deletePhotoStorage(photo.id);

      setPhotos((current) => current.filter((item) => item.id !== photo.id));
    } catch (err) {
      console.error(err);
      setError("Unable to delete photo.");
    }
  }

  // --------------------------------------------------
  // FILTER PHOTOS
  // --------------------------------------------------

  const filteredPhotos = useMemo(() => {
    return photos.filter((photo) => {
      const matchesCategory =
        activeCategory === "All Photos" || photo.categoryId === activeCategory;

      const matchesSearch = (photo.name || "")
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [photos, activeCategory, search]);

  function getCategoryCount(categoryId) {
    return photos.filter((photo) => photo.categoryId === categoryId).length;
  }

  const activeCategoryName =
    activeCategory === "All Photos"
      ? "All Photos"
      : categories.find((category) => category.id === activeCategory)?.name ||
        "All Photos";

  // --------------------------------------------------
  // SHARED TAILWIND CLASSES
  // --------------------------------------------------

  const buttonPrimary =
    "flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50";

  const buttonSecondary =
    "rounded-xl px-4 py-2.5 text-sm font-semibold text-text-dull transition hover:bg-hover";

  const iconButton = "rounded-lg p-2 text-text-dull transition hover:bg-hover";

  const navButton =
    "flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm transition";

  const inputStyle =
    "w-full rounded-xl border border-border bg-body px-4 py-3 text-sm text-text outline-none transition placeholder:text-text-dull focus:border-primary";

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (loading) {
    return (
      <div
        data-theme={theme}
        className="flex min-h-screen w-full items-center justify-center bg-body text-text"
      >
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-white shadow-lg">
            <Aperture size={34} />
            <span className="absolute -right-1 -top-1 h-4 w-4 animate-pulse rounded-full border-2 border-background bg-green-500" />
          </div>

          <div>
            <h2 className="text-lg font-bold">Loading Frame Gallery...</h2>
            <p className="mt-2 text-sm text-text-dull">
              Checking your gallery folder.
            </p>
          </div>

          <div className="h-1.5 w-40 overflow-hidden rounded-full bg-border">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // FOLDER CONNECTION SCREEN
  // --------------------------------------------------

  if (!connected || needsPermission) {
    return (
      <div
        data-theme={theme}
        className="flex min-h-screen w-full items-center justify-center bg-body p-5 text-text"
      >
        <div className="w-full max-w-md rounded-3xl border border-border bg-background p-8 shadow-xl sm:p-10">
          <div className="mb-8 flex items-center justify-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">
              <Aperture size={25} />
            </div>

            <div className="text-2xl font-extrabold tracking-tight">
              Frame<span className="text-primary">.</span>
            </div>
          </div>

          <div className="mb-6 flex justify-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary-light text-primary">
              <FolderInput size={38} />
            </div>
          </div>

          <div className="text-center">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">
              Your personal gallery
            </p>

            <h1 className="text-2xl font-bold tracking-tight">
              Connect your gallery folder
            </h1>

            <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-text-dull">
              Select a folder to store and organize your photos. Your gallery
              will be saved in that folder.
            </p>
          </div>

          <div className="mt-7 flex items-start gap-3 rounded-xl border border-border bg-body p-4">
            <HardDrive className="mt-0.5 shrink-0 text-primary" size={20} />

            <div>
              <p className="text-sm font-semibold">Your folder, your photos</p>
              <p className="mt-1 text-xs leading-5 text-text-dull">
                Photos and gallery information are stored in the folder you
                select.
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            onClick={handleConnectFolder}
            className={`${buttonPrimary} mt-7 w-full`}
          >
            <Folder size={18} />
            {needsPermission ? "Reconnect Gallery Folder" : "Select Folder"}
          </button>

          <p className="mt-5 text-center text-xs text-text-dull">
            You may need to grant folder access again in a different browser or
            computer.
          </p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // MAIN GALLERY
  // --------------------------------------------------

  return (
    <div
      data-theme={theme}
      className="min-h-screen bg-body text-text transition-colors duration-200"
    >
      <div className="flex min-h-screen">
        {/* SIDEBAR */}

        <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-background px-5 py-7 md:flex">
          {/* BRAND */}

          <div className="mb-9 flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
              <Aperture size={24} />
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight">
              Frame<span className="text-primary">.</span>
            </h1>
          </div>

          {/* UPLOAD BUTTON */}

          <button
            onClick={openFilePicker}
            disabled={uploading}
            className={`${buttonPrimary} mb-9 w-full shadow-sm hover:-translate-y-0.5`}
          >
            <Plus size={18} />
            {uploading ? "Uploading..." : "Add Photos"}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleUpload}
          />

          {/* LIBRARY */}

          <div className="mb-8">
            <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[0.18em] text-text-dull">
              Library
            </p>

            <button
              onClick={() => setActiveCategory("All Photos")}
              className={`${navButton} ${
                activeCategory === "All Photos"
                  ? "bg-primary-light text-primary"
                  : "text-text-dull hover:bg-hover"
              }`}
            >
              <span className="flex items-center gap-3 font-semibold">
                <Images size={18} />
                All Photos
              </span>

              <span className="text-xs font-semibold">{photos.length}</span>
            </button>
          </div>

          {/* CATEGORIES */}

          <div className="mb-8">
            <div className="mb-3 flex items-center justify-between px-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-text-dull">
                Categories
              </p>

              <button
                onClick={() => {
                  setNewCategory("");
                  setShowCategoryModal(true);
                }}
                title="Add category"
                className={iconButton}
              >
                <Plus size={17} />
              </button>
            </div>

            <div className="space-y-1">
              {categories.length === 0 ? (
                <p className="px-3 py-3 text-xs text-text-dull">
                  No categories yet.
                </p>
              ) : (
                categories.map((category) => (
                  <button
                    key={category.id}
                    onClick={() => setActiveCategory(category.id)}
                    className={`${navButton} ${
                      activeCategory === category.id
                        ? "bg-primary-light text-primary"
                        : "text-text-dull hover:bg-hover"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Folder size={17} className="shrink-0" />
                      <span className="truncate font-medium">
                        {category.name}
                      </span>
                    </span>

                    <span className="text-xs">
                      {getCategoryCount(category.id)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* SIDEBAR FOOTER */}

          <div className="mt-auto">
            <div className="mb-5 rounded-2xl border border-border bg-body p-4">
              <div className="mb-3 flex items-center gap-2">
                <HardDrive size={16} className="text-primary" />
                <span className="text-xs font-semibold">My Gallery</span>
              </div>

              <p className="text-2xl font-bold">{photos.length}</p>
              <p className="mt-1 text-xs text-text-dull">Photos stored</p>

              <div className="mt-4 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                <span className="text-xs text-text-dull">Folder connected</span>
              </div>
            </div>

            <button
              onClick={toggleTheme}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-text-dull transition hover:bg-hover"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
              {isDark ? "Light Mode" : "Dark Mode"}
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT */}

        <main className="min-w-0 flex-1">
          {/* TOPBAR */}

          <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between gap-4 border-b border-border bg-background px-5 sm:px-8 lg:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white md:hidden">
                <Aperture size={21} />
              </div>

              <div className="min-w-0">
                <p className="hidden text-xs text-text-dull sm:block">
                  My Gallery
                </p>
                <p className="truncate text-sm font-semibold">
                  {activeCategoryName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              <div className="relative w-36 sm:w-64">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-text-dull"
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search photos..."
                  className="w-full rounded-xl border border-border bg-body py-2.5 pl-9 pr-3 text-xs text-text outline-none transition placeholder:text-text-dull focus:border-primary"
                />
              </div>

              <button
                onClick={toggleTheme}
                title="Toggle theme"
                className={iconButton}
              >
                {isDark ? <Sun size={19} /> : <Moon size={19} />}
              </button>
            </div>
          </header>

          {/* PAGE BODY */}

          <div className="px-5 py-8 sm:px-8 lg:px-10">
            {/* MOBILE CATEGORY NAV */}

            <div className="mb-7 flex items-center gap-2 overflow-x-auto pb-1 md:hidden">
              <button
                onClick={() => setActiveCategory("All Photos")}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${
                  activeCategory === "All Photos"
                    ? "bg-primary text-white"
                    : "bg-background text-text-dull"
                }`}
              >
                All Photos
              </button>

              {categories.map((category) => (
                <button
                  key={category.id}
                  onClick={() => setActiveCategory(category.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${
                    activeCategory === category.id
                      ? "bg-primary text-white"
                      : "bg-background text-text-dull"
                  }`}
                >
                  {category.name}
                </button>
              ))}

              <button
                onClick={() => setShowCategoryModal(true)}
                className={`${buttonPrimary} shrink-0 rounded-full px-3 py-2 text-xs`}
              >
                <Plus size={14} />
                Category
              </button>
            </div>

            {/* PAGE HEADING */}

            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  Your collection
                </p>

                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {activeCategoryName}
                </h2>

                <p className="mt-2 text-sm text-text-dull">
                  {filteredPhotos.length}{" "}
                  {filteredPhotos.length === 1 ? "photo" : "photos"}
                  {search ? " found" : " in your collection"}
                </p>
              </div>

              <button
                onClick={openFilePicker}
                disabled={uploading}
                className={`${buttonPrimary} hover:-translate-y-0.5`}
              >
                <Upload size={17} />
                {uploading ? "Uploading..." : "Add Photos"}
              </button>
            </div>

            {/* ERROR */}

            {error && (
              <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                <span>{error}</span>
                <button onClick={() => setError("")}>
                  <X size={17} />
                </button>
              </div>
            )}

            {/* TOOLBAR */}

            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-text-dull">
                <LayoutGrid size={16} />
                <span>Photo Gallery</span>
              </div>

              <span className="text-xs text-text-dull">
                {photos.length} total
              </span>
            </div>

            {/* PHOTO GRID */}

            {filteredPhotos.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="group overflow-hidden rounded-2xl border border-border bg-background transition duration-200 hover:-translate-y-1 hover:shadow-lg"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-body">
                      <img
                        src={photo.url || photo.src || photo.dataUrl}
                        alt={photo.name || "Gallery photo"}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        loading="lazy"
                      />

                      <button
                        onClick={() => handleDeletePhoto(photo)}
                        title="Delete photo"
                        className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl bg-black/50 text-white opacity-0 backdrop-blur-sm transition hover:bg-red-500 group-hover:opacity-100"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="p-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3
                          className="min-w-0 truncate text-sm font-semibold"
                          title={photo.name}
                        >
                          {photo.name || "Untitled photo"}
                        </h3>

                        <div className="relative shrink-0">
                          <button
                            onClick={() =>
                              setOpenCategoryMenu(
                                openCategoryMenu === photo.id ? null : photo.id,
                              )
                            }
                            title="Change category"
                            className={iconButton}
                          >
                            <MoreHorizontal size={19} />
                          </button>

                          {openCategoryMenu === photo.id && (
                            <>
                              <button
                                aria-label="Close category menu"
                                className="fixed inset-0 z-30 cursor-default"
                                onClick={() => setOpenCategoryMenu(null)}
                              />

                              <div className="absolute right-0 top-9 z-40 w-48 rounded-xl border border-border bg-background p-2 shadow-xl">
                                <p className="px-2 py-2 text-[10px] font-bold uppercase tracking-wider text-text-dull">
                                  Move to category
                                </p>

                                <button
                                  onClick={() =>
                                    handleAssignCategory(photo.id, null)
                                  }
                                  className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs transition hover:bg-hover"
                                >
                                  <span>No category</span>
                                  {!photo.categoryId && (
                                    <Check size={15} className="text-primary" />
                                  )}
                                </button>

                                {categories.map((category) => (
                                  <button
                                    key={category.id}
                                    onClick={() =>
                                      handleAssignCategory(
                                        photo.id,
                                        category.id,
                                      )
                                    }
                                    className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs transition hover:bg-hover"
                                  >
                                    <span className="truncate">
                                      {category.name}
                                    </span>

                                    {photo.categoryId === category.id && (
                                      <Check
                                        size={15}
                                        className="text-primary"
                                      />
                                    )}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Folder size={14} className="shrink-0 text-primary" />

                        <span className="truncate text-xs text-text-dull">
                          {categories.find(
                            (category) => category.id === photo.categoryId,
                          )?.name || "No category"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* EMPTY STATE */

              <div className="flex min-h-[360px] flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-background/60 px-6 py-12 text-center">
                <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary-light text-primary">
                  {search ? <Search size={34} /> : <ImagePlus size={36} />}
                </div>

                <h3 className="text-lg font-bold">
                  {search
                    ? "No photos found"
                    : activeCategory === "All Photos"
                      ? "Your gallery is empty"
                      : "No photos in this category"}
                </h3>

                <p className="mt-2 max-w-sm text-sm leading-6 text-text-dull">
                  {search
                    ? "Try searching with a different name."
                    : activeCategory === "All Photos"
                      ? "Start building your collection by adding your first photos."
                      : "Add photos or move existing photos into this category."}
                </p>

                {!search && (
                  <button
                    onClick={openFilePicker}
                    className={`${buttonPrimary} mt-6`}
                  >
                    <Plus size={17} />
                    Add Photos
                  </button>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* CATEGORY MODAL */}

      {showCategoryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowCategoryModal(false);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 text-text shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Create category</h3>
                <p className="mt-1 text-xs text-text-dull">
                  Organize your photos into collections.
                </p>
              </div>

              <button
                onClick={() => setShowCategoryModal(false)}
                className={iconButton}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleAddCategory}>
              <label className="mb-2 block text-xs font-semibold">
                Category name
              </label>

              <input
                autoFocus
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                placeholder="e.g. Travel, Work, Family..."
                className={inputStyle}
              />

              <div className="mt-7 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(false)}
                  className={buttonSecondary}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!newCategory.trim()}
                  className={buttonPrimary}
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
