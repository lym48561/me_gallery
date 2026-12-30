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

  const [showCategoryInput, setShowCategoryInput] = useState(false);
  const [newCategory, setNewCategory] = useState("");

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(false);

  const [openCategoryMenu, setOpenCategoryMenu] = useState(null);

  const fileInput = useRef(null);

  // LOAD GALLERY

  async function loadGallery() {
    try {
      setError("");

      const result = await loadSavedGallery();

      if (!result) {
        setConnected(false);
        setPhotos([]);
        setCategories([]);
        return;
      }

      if (result.needsPermission) {
        setConnected(false);
        setNeedsPermission(true);
        return;
      }

      setPhotos(result.photos);
      setCategories(result.categories);
      setConnected(true);
      setNeedsPermission(false);
    } catch (err) {
      console.error(err);
      setError(err.message || "Could not load gallery.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGallery();
  }, []);

  // CONNECT FOLDER

  async function handleConnectFolder() {
    try {
      setLoading(true);
      setError("");

      const result = await connectGalleryFolder();

      setPhotos(result.photos);
      setCategories(result.categories);
      setConnected(true);
      setNeedsPermission(false);
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Could not connect folder.");
      }
    } finally {
      setLoading(false);
    }
  }

  // THEME

  useEffect(() => {
    localStorage.setItem("frame-theme", theme);
  }, [theme]);

  // UPLOAD PHOTOS

  async function handleUpload(event) {
    const files = Array.from(event.target.files || []).filter((file) =>
      file.type.startsWith("image/"),
    );

    if (!files.length) {
      event.target.value = "";
      return;
    }

    const selectedCategory =
      activeCategory === "All Photos"
        ? null
        : categories.find((category) => category.name === activeCategory)?.id ||
          null;

    try {
      setUploading(true);
      setError("");

      await uploadPhotos(files, selectedCategory);

      await loadGallery();
    } catch (err) {
      console.error(err);
      setError(err.message || "Could not save photos.");
      alert(err.message || "Could not save photos.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  // CREATE CATEGORY

  async function addCategory(event) {
    event.preventDefault();

    const name = newCategory.trim();

    if (!name) return;

    try {
      const category = await createCategory(name);

      setCategories((current) => [...current, category]);
      setActiveCategory(category.name);
      setNewCategory("");
      setShowCategoryInput(false);
    } catch (err) {
      alert(err.message || "Could not create category.");
    }
  }

  // DELETE PHOTO

  async function deletePhoto(id) {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this photo?",
    );

    if (!confirmed) return;

    try {
      await deletePhotoStorage(id);

      setPhotos((current) => current.filter((photo) => photo.id !== id));
    } catch (err) {
      alert(err.message || "Could not delete photo.");
    }
  }

  // ASSIGN CATEGORY

  async function handleAssignCategory(photoId, value) {
    const categoryId = value === "" ? null : value;

    try {
      await assignPhotoCategory(photoId, categoryId);

      const selectedCategory = categories.find(
        (category) => category.id === categoryId,
      );

      setPhotos((current) =>
        current.map((photo) =>
          photo.id === photoId
            ? {
                ...photo,
                categoryId,
                category: selectedCategory?.name || null,
              }
            : photo,
        ),
      );

      return true;
    } catch (err) {
      alert(err.message || "Could not assign category.");
      return false;
    }
  }

  // FILTER PHOTOS

  const filteredPhotos = useMemo(() => {
    return photos.filter((photo) => {
      const matchesCategory =
        activeCategory === "All Photos" || photo.category === activeCategory;

      const matchesSearch = photo.name
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [photos, activeCategory, search]);

  // CATEGORY COUNT

  function getCategoryCount(category) {
    return photos.filter((photo) => photo.category === category).length;
  }

  // LOADING

  if (loading) {
    return (
      <div className={`app ${theme}`}>
        <div className="empty-state">
          <h2>Loading Frame Gallery...</h2>
          <p>Checking your gallery folder.</p>
        </div>
      </div>
    );
  }

  // FOLDER CONNECTION SCREEN

  if (!connected) {
    return (
      <div className={`app ${theme}`}>
        <div className="empty-state">
          <div className="empty-icon">
            <HardDrive size={38} />
          </div>

          <h2>
            {needsPermission
              ? "Gallery folder permission required"
              : "Connect your Gallery folder"}
          </h2>

          <p>
            Select the shared Frame Gallery project folder. Your photos and
            categories will be stored inside it.
          </p>

          {error && <p style={{ color: "#dc2626" }}>{error}</p>}

          <button className="add-button" onClick={handleConnectFolder}>
            <Folder size={18} />
            {needsPermission ? "Grant Folder Access" : "Select Gallery Folder"}
          </button>

          <p style={{ marginTop: 15, fontSize: 12 }}>
            Select the main Frame-Gallery folder, not the data folder.
          </p>
        </div>
      </div>
    );
  }

  // MAIN UI

  return (
    <div className={`app ${theme}`}>
      {/* SIDEBAR */}

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Aperture size={23} />
          </div>

          <span>
            Frame<span className="brand-dot">.</span>
          </span>
        </div>

        <button
          className="upload-button"
          onClick={() => fileInput.current?.click()}
          disabled={uploading}
        >
          <Upload size={18} />
          {uploading ? "Saving..." : "Upload Photos"}
        </button>

        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={handleUpload}
        />

        {/* LIBRARY */}

        <div className="sidebar-section">
          <div className="section-title">LIBRARY</div>

          <button
            className={`nav-item ${
              activeCategory === "All Photos" ? "active" : ""
            }`}
            onClick={() => setActiveCategory("All Photos")}
          >
            <Images size={18} />
            <span>All Photos</span>
            <span className="count">{photos.length}</span>
          </button>
        </div>

        {/* CATEGORIES */}

        <div className="sidebar-section">
          <div className="section-heading">
            <span className="section-title">CATEGORIES</span>

            <button
              className="icon-button"
              onClick={() => setShowCategoryInput(true)}
              title="Add category"
            >
              <Plus size={17} />
            </button>
          </div>

          {categories.length > 0 ? (
            categories.map((category) => (
              <button
                key={category.id}
                className={`nav-item ${
                  activeCategory === category.name ? "active" : ""
                }`}
                onClick={() => setActiveCategory(category.name)}
              >
                <Folder size={17} />
                <span>{category.name}</span>
                <span className="count">{getCategoryCount(category.name)}</span>
              </button>
            ))
          ) : (
            <p className="section-title" style={{ padding: "8px 10px" }}>
              No categories yet
            </p>
          )}
        </div>

        {/* SIDEBAR BOTTOM */}

        <div className="sidebar-bottom">
          <div className="storage-info">
            <Images size={18} />
            <div>
              <strong>My Gallery</strong>
              <span>{photos.length} photos uploaded</span>
            </div>
          </div>

          <button
            className="theme-button"
            onClick={() =>
              setTheme((current) => (current === "light" ? "dark" : "light"))
            }
          >
            {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}

            <span>{theme === "light" ? "Dark Mode" : "Light Mode"}</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Library / <strong>{activeCategory}</strong>
          </div>

          <div className="search-box">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search photos..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </header>

        <section className="gallery-content">
          {/* HEADING */}

          <div className="page-heading">
            <div>
              <span className="eyebrow">YOUR PERSONAL COLLECTION</span>

              <h1>{activeCategory}</h1>

              <p>{filteredPhotos.length} photos in your gallery</p>
            </div>

            <button
              className="add-button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
            >
              <ImagePlus size={18} />
              {uploading ? "Saving..." : "Add Photos"}
            </button>
          </div>

          {/* ERROR */}

          {error && (
            <div
              style={{
                padding: 12,
                marginBottom: 18,
                borderRadius: 8,
                background: "#fee2e2",
                color: "#991b1b",
              }}
            >
              {error}

              <button
                onClick={loadGallery}
                style={{
                  marginLeft: 12,
                  textDecoration: "underline",
                }}
              >
                Retry
              </button>
            </div>
          )}

          {/* TOOLBAR */}

          <div className="gallery-toolbar">
            <div className="gallery-label">
              <LayoutGrid size={18} />
              Gallery
            </div>

            <span>{filteredPhotos.length} Items</span>
          </div>

          {/* PHOTO GRID */}

          {filteredPhotos.length > 0 ? (
            <div className="photo-grid">
              {filteredPhotos.map((photo) => (
                <div className="photo-card" key={photo.id}>
                  <div className="photo-image">
                    <img src={photo.url} alt={photo.name} loading="lazy" />

                    <button
                      className="delete-button"
                      onClick={() => deletePhoto(photo.id)}
                      title="Delete photo"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  <div className="photo-details">
                    <strong>{photo.name}</strong>

                    <div className="relative mt-2 flex items-center justify-between">
                      <span>{photo.category || "No category"}</span>

                      <button
                        className="icon-button"
                        title="Assign category"
                        onClick={() =>
                          setOpenCategoryMenu(
                            openCategoryMenu === photo.id ? null : photo.id,
                          )
                        }
                      >
                        <FolderInput size={17} />
                      </button>

                      {openCategoryMenu === photo.id && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setOpenCategoryMenu(null)}
                          />

                          <div className="absolute right-0 top-10 z-50 w-56 overflow-hidden rounded-xl border border-gray-200 bg-white p-2 text-gray-800 shadow-xl dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100">
                            <div className="px-3 py-2 text-xs font-semibold tracking-wider text-gray-400">
                              MOVE TO CATEGORY
                            </div>

                            <div className="max-h-56 overflow-y-auto">
                              {categories.length > 0 ? (
                                categories.map((category) => (
                                  <button
                                    key={category.id}
                                    onClick={async () => {
                                      const success =
                                        await handleAssignCategory(
                                          photo.id,
                                          category.id,
                                        );

                                      if (success) {
                                        setOpenCategoryMenu(null);
                                      }
                                    }}
                                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-800 ${
                                      photo.categoryId === category.id
                                        ? "bg-gray-100 font-medium dark:bg-gray-800"
                                        : ""
                                    }`}
                                  >
                                    <span className="flex items-center gap-3">
                                      <Folder
                                        size={16}
                                        className="text-gray-400"
                                      />
                                      {category.name}
                                    </span>

                                    {photo.categoryId === category.id && (
                                      <Check
                                        size={16}
                                        className="text-blue-500"
                                      />
                                    )}
                                  </button>
                                ))
                              ) : (
                                <p className="px-3 py-4 text-center text-sm text-gray-400">
                                  No categories available
                                </p>
                              )}
                            </div>

                            <div className="my-2 border-t border-gray-200 dark:border-gray-700" />

                            <button
                              onClick={async () => {
                                const success = await handleAssignCategory(
                                  photo.id,
                                  "",
                                );

                                if (success) {
                                  setOpenCategoryMenu(null);
                                }
                              }}
                              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                            >
                              <Folder size={16} />
                              No category
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                <Images size={38} />
              </div>

              <h2>{search ? "No photos found" : "Your gallery is empty"}</h2>

              <p>Upload your first photos to start building your collection.</p>

              {!search && (
                <button
                  className="add-button"
                  onClick={() => fileInput.current?.click()}
                >
                  <ImagePlus size={18} />
                  Upload Photos
                </button>
              )}
            </div>
          )}
        </section>
      </main>

      {/* NEW CATEGORY MODAL */}

      {showCategoryInput && (
        <div className="modal-overlay">
          <form className="category-modal" onSubmit={addCategory}>
            <div className="modal-heading">
              <h2>New Category</h2>

              <button
                type="button"
                className="icon-button"
                onClick={() => setShowCategoryInput(false)}
              >
                <X size={19} />
              </button>
            </div>

            <label>Category Name</label>

            <input
              autoFocus
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              placeholder="Enter category name..."
              maxLength={32}
            />

            <div className="modal-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => setShowCategoryInput(false)}
              >
                Cancel
              </button>

              <button type="submit" className="add-button">
                Create Category
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
