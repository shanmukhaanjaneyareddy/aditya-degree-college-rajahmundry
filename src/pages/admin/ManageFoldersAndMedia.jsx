import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  FolderPlus,
  Folder,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Home,
  Image as ImageIcon,
  Play,
  Youtube,
  Plus,
  GripVertical,
  Edit2,
  Check,
  X,
  Download,
  ExternalLink,
  Calendar,
} from 'lucide-react';
import { useCollegeData } from '../../context/CollegeDataContext';
import { uploadMediaToCloud } from '../../config/cloudinary';
import {
  extractYouTubeId,
  isYouTubeUrl,
  getYouTubeThumbnailUrl,
} from '../../config/youtube';
import SmartImageInput from '../../components/SmartImageInput';

const getYearSortScore = (yr) => {
  const match = String(yr || '').match(/(\d{4})/);
  return match ? Number(match[1]) : -Infinity;
};

export default function ManageFoldersAndMedia({ section, sectionLabel }) {
  const {
    data,
    addFolder,
    renameFolder,
    reorderFolders,
    deleteFolder,
    addMediaItems,
    reorderMediaItems,
    deleteMediaItem,
  } = useCollegeData();

  const academicYearOptions = useMemo(() => {
    const base = Array.isArray(data.academicYears) ? [...data.academicYears] : [];
    const unique = Array.from(new Set(base.filter(Boolean)));
    return unique.length > 0 ? unique : ['2025-2026'];
  }, [data.academicYears]);

  const newestAcademicYear = useMemo(() => {
    const sorted = [...academicYearOptions].sort((a, b) => {
      const scoreA = getYearSortScore(a);
      const scoreB = getYearSortScore(b);
      if (scoreA !== scoreB) return scoreB - scoreA;
      return String(b).localeCompare(String(a));
    });
    return sorted[0] || '2025-2026';
  }, [academicYearOptions]);

  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedAcademicYear, setSelectedAcademicYear] = useState(newestAcademicYear);
  const [caption, setCaption] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deletingMediaIds, setDeletingMediaIds] = useState(() => new Set());

  // Pending upload academic-year prompt state (supports both 'image' and 'video')
  const [pendingUpload, setPendingUpload] = useState(null);
  const [pendingYear, setPendingYear] = useState(newestAcademicYear);

  // Lightbox preview index for folderMedia
  const [previewIndex, setPreviewIndex] = useState(null);

  // Inline folder rename state
  const [renamingFolderId, setRenamingFolderId] = useState(null);
  const [renameFolderVal, setRenameFolderVal] = useState('');

  // Drag-and-drop state for folder reordering
  const [draggedFolderId, setDraggedFolderId] = useState(null);
  const [dragOverFolderId, setDragOverFolderId] = useState(null);

  // Drag-and-drop state for photo/video reordering inside a folder
  const [draggedMediaId, setDraggedMediaId] = useState(null);
  const [dragOverMediaId, setDragOverMediaId] = useState(null);

  const sectionFolders = useMemo(
    () => data.folders.filter((f) => f.section === section),
    [data.folders, section]
  );

  const currentFolder = useMemo(
    () => sectionFolders.find((f) => f.id === currentFolderId) || null,
    [sectionFolders, currentFolderId]
  );

  const breadcrumbs = useMemo(() => {
    const trail = [];
    const map = new Map(data.folders.map((f) => [f.id, f]));
    let cursor = currentFolderId ? map.get(currentFolderId) : null;
    while (cursor) {
      trail.unshift(cursor);
      cursor = cursor.parentId ? map.get(cursor.parentId) : null;
    }
    return trail;
  }, [currentFolderId, data.folders]);

  const childFolders = useMemo(() => {
    return sectionFolders
      .filter((f) => (f.parentId || null) === currentFolderId)
      .sort((a, b) => {
        const orderA = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER;
        const orderB = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      });
  }, [sectionFolders, currentFolderId]);

  const folderMedia = useMemo(() => {
    if (!currentFolderId) return [];
    return data.mediaItems
      .filter((m) => m.section === section && m.folderId === currentFolderId)
      .sort((a, b) => {
        const orderA = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER;
        const orderB = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0);
      });
  }, [data.mediaItems, section, currentFolderId]);

  useEffect(() => {
    setSelectedAcademicYear((prev) =>
      academicYearOptions.includes(prev) ? prev : newestAcademicYear
    );
  }, [academicYearOptions, newestAcademicYear]);

  useEffect(() => {
    setPreviewIndex(null);
    setPendingUpload(null);
  }, [currentFolderId, section]);

  useEffect(() => {
    if (previewIndex === null) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPreviewIndex(null);
      } else if (e.key === 'ArrowLeft') {
        setPreviewIndex((prev) =>
          prev === null ? null : (prev - 1 + folderMedia.length) % folderMedia.length
        );
      } else if (e.key === 'ArrowRight') {
        setPreviewIndex((prev) =>
          prev === null ? null : (prev + 1) % folderMedia.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewIndex, folderMedia.length]);

  const handleCreateFolder = (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    addFolder({
      section,
      parentId: currentFolderId,
      name: newFolderName.trim(),
      academicYear: selectedAcademicYear,
    });
    setNewFolderName('');
  };

  const moveFolderToIndex = (fromIndex, toIndex) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= childFolders.length ||
      toIndex >= childFolders.length
    ) {
      return;
    }
    const updated = [...childFolders];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    reorderFolders(updated.map((f) => f.id));
  };

  const handleFolderDragStart = (e, folderId) => {
    if (renamingFolderId === folderId) {
      e.preventDefault();
      return;
    }
    setDraggedFolderId(folderId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', folderId);
  };

  const handleFolderDragOver = (e, targetFolderId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverFolderId !== targetFolderId) {
      setDragOverFolderId(targetFolderId);
    }
  };

  const handleFolderDrop = (e, targetFolderId) => {
    e.preventDefault();
    const sourceId = draggedFolderId || e.dataTransfer.getData('text/plain');
    setDraggedFolderId(null);
    setDragOverFolderId(null);

    if (!sourceId || sourceId === targetFolderId) return;

    const fromIndex = childFolders.findIndex((f) => f.id === sourceId);
    const toIndex = childFolders.findIndex((f) => f.id === targetFolderId);
    moveFolderToIndex(fromIndex, toIndex);
  };

  const handleFolderDragEnd = () => {
    setDraggedFolderId(null);
    setDragOverFolderId(null);
  };

  const moveMediaToIndex = (fromIndex, toIndex) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= folderMedia.length ||
      toIndex >= folderMedia.length
    ) {
      return;
    }
    const updated = [...folderMedia];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    reorderMediaItems(updated.map((m) => m.id));
  };

  const handleMediaDragStart = (e, mediaId) => {
    setDraggedMediaId(mediaId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', mediaId);
  };

  const handleMediaDragOver = (e, targetMediaId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverMediaId !== targetMediaId) {
      setDragOverMediaId(targetMediaId);
    }
  };

  const handleMediaDrop = (e, targetMediaId) => {
    e.preventDefault();
    const sourceId = draggedMediaId || e.dataTransfer.getData('text/plain');
    setDraggedMediaId(null);
    setDragOverMediaId(null);

    if (!sourceId || sourceId === targetMediaId) return;

    const fromIndex = folderMedia.findIndex((m) => m.id === sourceId);
    const toIndex = folderMedia.findIndex((m) => m.id === targetMediaId);
    moveMediaToIndex(fromIndex, toIndex);
  };

  const handleMediaDragEnd = () => {
    setDraggedMediaId(null);
    setDragOverMediaId(null);
  };

  const handleDeleteMediaItem = async (e, item, idx) => {
    e.stopPropagation();
    if (!item?.id || deletingMediaIds.has(item.id)) return;

    setDeletingMediaIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });

    try {
      await deleteMediaItem(item.id);
      setPreviewIndex((prev) => {
        if (prev === null || prev === idx) return null;
        return prev > idx ? prev - 1 : prev;
      });
    } catch (err) {
      alert('Failed to delete item: ' + (err?.message || 'Unknown error'));
    } finally {
      setDeletingMediaIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  // Step 1 (Photos): Auto-select newest academic year and open confirmation modal
  const handleProcessPhotoFiles = useCallback(
    (files) => {
      const validFiles = Array.from(files || []).filter(
        (f) => f && f.type && f.type.startsWith('image/')
      );
      if (validFiles.length === 0 || !currentFolderId) return;

      setPendingUpload({ type: 'image', files: validFiles });
      setPendingYear(newestAcademicYear);
    },
    [currentFolderId, newestAcademicYear]
  );

  // Step 1 (YouTube): Validate URL, auto-select newest academic year, and open confirmation modal
  const handleAddYouTubeVideo = (e) => {
    e.preventDefault();
    if (!currentFolderId || !youtubeUrl.trim()) return;

    const videoId = extractYouTubeId(youtubeUrl);
    if (!videoId) {
      alert(
        'Please enter a valid YouTube video URL (e.g., https://youtu.be/... or https://www.youtube.com/watch?v=...).'
      );
      return;
    }

    setPendingUpload({ type: 'video', videoId });
    setPendingYear(newestAcademicYear);
  };

  // Step 2 (Both Photos & YouTube): Confirm academic year and save
  const handleConfirmPendingUpload = async () => {
    if (!pendingUpload || !currentFolderId) return;

    const assignedYear = pendingYear || newestAcademicYear;
    setUploading(true);
    try {
      if (pendingUpload.type === 'image') {
        const uploadedItems = [];
        for (const file of pendingUpload.files) {
          const url = await uploadMediaToCloud(file, 'image');
          uploadedItems.push({
            id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            folderId: currentFolderId,
            section,
            mediaType: 'image',
            url,
            caption: caption.trim(),
            academicYear: assignedYear,
            uploadedAt: new Date().toISOString(),
          });
        }
        await addMediaItems(uploadedItems);
      } else if (pendingUpload.type === 'video') {
        await addMediaItems([
          {
            id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            folderId: currentFolderId,
            section,
            mediaType: 'video',
            url: `https://youtu.be/${pendingUpload.videoId}`,
            caption: caption.trim(),
            academicYear: assignedYear,
            uploadedAt: new Date().toISOString(),
          },
        ]);
        setYoutubeUrl('');
      }

      setPendingUpload(null);
      setCaption('');
    } catch (err) {
      alert('Failed saving media: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleCancelPendingUpload = () => {
    if (uploading) return;
    setPendingUpload(null);
  };

  const activePreviewItem =
    previewIndex !== null && folderMedia[previewIndex] ? folderMedia[previewIndex] : null;
  const activePreviewIsVideo = activePreviewItem
    ? activePreviewItem.mediaType === 'video' || isYouTubeUrl(activePreviewItem.url)
    : false;
  const activePreviewYtId = activePreviewIsVideo
    ? extractYouTubeId(activePreviewItem?.url)
    : null;

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center gap-2 bg-white px-4 py-3 rounded-xl border border-slate-200 text-sm">
        <button
          type="button"
          onClick={() => setCurrentFolderId(null)}
          className="inline-flex items-center gap-1.5 font-bold text-aditya-blue hover:text-amber-600"
        >
          <Home className="w-4 h-4" />
          <span>{sectionLabel} Root</span>
        </button>

        {breadcrumbs.map((crumb) => (
          <React.Fragment key={crumb.id}>
            <ChevronRight className="w-4 h-4 text-slate-400" />
            <button
              type="button"
              onClick={() => setCurrentFolderId(crumb.id)}
              className="font-bold text-amber-600 hover:underline"
            >
              {crumb.name}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Create Folder / Subfolder Box */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <h3 className="text-base font-extrabold text-aditya-navy mb-3 flex items-center gap-2">
          <FolderPlus className="w-5 h-5 text-amber-600" />
          <span>
            {currentFolderId
              ? `Create Subfolder inside "${breadcrumbs[breadcrumbs.length - 1]?.name}"`
              : `Create New Main Folder in ${sectionLabel}`}
          </span>
        </h3>

        <form onSubmit={handleCreateFolder} className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            required
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder={
              currentFolderId ? 'e.g. 25 NOV 2026' : 'e.g. NSS or AI Expo'
            }
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm flex-1 min-w-[200px]"
          />

          <select
            value={selectedAcademicYear}
            onChange={(e) => setSelectedAcademicYear(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900"
            title="Select Academic Year"
          >
            {academicYearOptions.map((yr) => (
              <option key={yr} value={yr}>
                AY {yr}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-aditya-navy hover:bg-aditya-blue text-amber-400 font-bold text-sm"
          >
            + Create Folder
          </button>
        </form>
      </div>

      {/* Subfolders List */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Folders ({childFolders.length}) — Click to open, rename, or drag & drop to reorder
          </h3>
          {childFolders.length > 1 && (
            <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
              Drag any folder card to change its public display order
            </span>
          )}
        </div>

        {childFolders.length === 0 ? (
          <p className="text-sm text-slate-500">No folders inside this level yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {childFolders.map((folder, index) => {
              const isDragging = draggedFolderId === folder.id;
              const isDragOver =
                dragOverFolderId === folder.id && draggedFolderId !== folder.id;
              const isRenaming = renamingFolderId === folder.id;

              return (
                <div
                  key={folder.id}
                  draggable={!isRenaming}
                  onDragStart={(e) => handleFolderDragStart(e, folder.id)}
                  onDragOver={(e) => handleFolderDragOver(e, folder.id)}
                  onDragLeave={() => {
                    if (dragOverFolderId === folder.id) setDragOverFolderId(null);
                  }}
                  onDrop={(e) => handleFolderDrop(e, folder.id)}
                  onDragEnd={handleFolderDragEnd}
                  className={`flex items-center justify-between p-4 rounded-xl border transition-all select-none ${
                    isDragging
                      ? 'opacity-50 border-amber-500 bg-amber-50 scale-[0.98]'
                      : isDragOver
                      ? 'border-2 border-dashed border-aditya-blue bg-blue-50/70 shadow-md scale-[1.01]'
                      : 'border-slate-200 hover:border-amber-400 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <span
                      className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 p-1 rounded"
                      title="Drag to reorder folder"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>

                    {isRenaming ? (
                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        <input
                          type="text"
                          autoFocus
                          value={renameFolderVal}
                          onChange={(e) => setRenameFolderVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (renameFolderVal.trim()) {
                                renameFolder(folder.id, renameFolderVal);
                              }
                              setRenamingFolderId(null);
                            } else if (e.key === 'Escape') {
                              setRenamingFolderId(null);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg border border-aditya-blue bg-white text-sm font-bold text-slate-900 w-full"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (renameFolderVal.trim()) {
                              renameFolder(folder.id, renameFolderVal);
                            }
                            setRenamingFolderId(null);
                          }}
                          className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 shrink-0"
                          title="Save Folder Name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingFolderId(null)}
                          className="p-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 shrink-0"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCurrentFolderId(folder.id)}
                        className="flex items-center gap-3 text-left flex-1 min-w-0"
                      >
                        <Folder className="w-6 h-6 text-amber-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 shrink-0">
                              #{index + 1}
                            </span>
                            <p className="font-bold text-slate-900 truncate">
                              {folder.name}
                            </p>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            AY {folder.academicYear}
                          </p>
                        </div>
                      </button>
                    )}
                  </div>

                  {!isRenaming && (
                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      {childFolders.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveFolderToIndex(index, index - 1)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200 disabled:opacity-30 disabled:pointer-events-none"
                            title="Move Earlier"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={index === childFolders.length - 1}
                            onClick={() => moveFolderToIndex(index, index + 1)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200 disabled:opacity-30 disabled:pointer-events-none"
                            title="Move Later"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setRenamingFolderId(folder.id);
                          setRenameFolderVal(folder.name);
                        }}
                        className="p-1.5 rounded-lg text-aditya-blue hover:bg-blue-100"
                        title="Rename Folder"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete folder "${folder.name}" and all media/subfolders inside it?`
                            )
                          ) {
                            deleteFolder(folder.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-100"
                        title="Delete Folder"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Photos & YouTube Video Adder + Drag-and-Drop Media Reorder */}
      {currentFolderId && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <div>
            <h3 className="text-base font-extrabold text-aditya-navy flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-aditya-blue" />
              <span>
                Add or Reorder Photos & YouTube Videos in "{breadcrumbs[breadcrumbs.length - 1]?.name}"
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select files, drag & drop images, paste with Ctrl+V, or add a YouTube link. The newest Academic Year is auto-selected; change it in the prompt if needed.
            </p>
          </div>

          <div>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional title / caption for photo or YouTube video..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <SmartImageInput
            multiple
            listenGlobalPaste
            disabled={uploading || Boolean(pendingUpload)}
            onFilesSelected={handleProcessPhotoFiles}
            label={
              uploading
                ? 'Uploading Images to Cloudinary...'
                : 'Upload, Drag & Drop, or Paste Event Photos (Ctrl+V)'
            }
            sublabel="Pick single/multiple files, drag images onto this box, or copy an image anywhere and press Ctrl+V"
          />

          <form
            onSubmit={handleAddYouTubeVideo}
            className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-red-50/50 border border-red-200/70"
          >
            <div className="flex items-center gap-2 text-red-600 font-bold text-sm">
              <Youtube className="w-5 h-5 shrink-0" />
              <span>YouTube Link:</span>
            </div>

            <input
              type="url"
              required
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="Paste YouTube URL (e.g. https://youtu.be/...)"
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm flex-1 min-w-[220px]"
            />

            <button
              type="submit"
              disabled={uploading || Boolean(pendingUpload)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm shadow disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>Add YouTube Video</span>
            </button>
          </form>

          {/* Post-Selection Academic Year Prompt (Photos & YouTube Videos) */}
          {pendingUpload && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
                <div className="flex items-center gap-2.5 text-aditya-navy">
                  <Calendar className="w-5 h-5 text-amber-600 shrink-0" />
                  <h4 className="text-base font-extrabold">
                    {pendingUpload.type === 'video'
                      ? 'Confirm Academic Year for YouTube Video'
                      : `Confirm Academic Year for Photo${pendingUpload.files.length > 1 ? 's' : ''}`}
                  </h4>
                </div>

                <p className="text-xs text-slate-600">
                  {pendingUpload.type === 'video'
                    ? 'YouTube video'
                    : `${pendingUpload.files.length} image${pendingUpload.files.length > 1 ? 's' : ''}`}{' '}
                  selected for{' '}
                  <strong className="text-slate-900">
                    {breadcrumbs[breadcrumbs.length - 1]?.name}
                  </strong>
                  . Existing items in this folder will not be changed.
                </p>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Academic Year (Auto-selected newest)
                  </label>
                  <select
                    value={pendingYear}
                    onChange={(e) => setPendingYear(e.target.value)}
                    disabled={uploading}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-aditya-blue"
                  >
                    {academicYearOptions.map((yr) => (
                      <option key={yr} value={yr}>
                        AY {yr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleCancelPendingUpload}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleConfirmPendingUpload}
                    className="px-5 py-2 rounded-xl bg-aditya-navy hover:bg-aditya-blue text-amber-400 text-sm font-bold shadow disabled:opacity-50"
                  >
                    {uploading
                      ? 'Saving...'
                      : pendingUpload.type === 'video'
                      ? 'Proceed & Add Video'
                      : 'Proceed & Upload'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {folderMedia.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Gallery Items ({folderMedia.length}) — Click any image to view full size
                </p>
                {folderMedia.length > 1 && (
                  <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                    Drag & drop any photo/video card to reorder its position
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {folderMedia.map((item, idx) => {
                  const isVideo = item.mediaType === 'video' || isYouTubeUrl(item.url);
                  const thumbSrc = isYouTubeUrl(item.url)
                    ? getYouTubeThumbnailUrl(item.url)
                    : item.url;
                  const itemYear = item.academicYear || currentFolder?.academicYear;
                  const isDragging = draggedMediaId === item.id;
                  const isDragOver =
                    dragOverMediaId === item.id && draggedMediaId !== item.id;

                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => handleMediaDragStart(e, item.id)}
                      onDragOver={(e) => handleMediaDragOver(e, item.id)}
                      onDragLeave={() => {
                        if (dragOverMediaId === item.id) setDragOverMediaId(null);
                      }}
                      onDrop={(e) => handleMediaDrop(e, item.id)}
                      onDragEnd={handleMediaDragEnd}
                      onClick={() => setPreviewIndex(idx)}
                      className={`relative group rounded-xl overflow-hidden border bg-slate-100 aspect-[4/3] cursor-pointer active:cursor-grabbing transition-all select-none ${
                        isDragging
                          ? 'opacity-45 border-amber-500 scale-[0.97]'
                          : isDragOver
                          ? 'border-2 border-dashed border-aditya-blue ring-2 ring-aditya-blue/30 scale-[1.02]'
                          : 'border-slate-200 hover:border-amber-400'
                      }`}
                    >
                      <img
                        src={thumbSrc}
                        alt={item.caption || 'Event media'}
                        className="w-full h-full object-cover pointer-events-none"
                      />

                      <div className="absolute top-2 left-2 flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[11px] font-bold shadow">
                          <GripVertical className="w-3 h-3 text-amber-400" />
                          <span>#{idx + 1}</span>
                        </span>
                        {itemYear && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/95 text-aditya-navy text-[10px] font-extrabold shadow">
                            AY {itemYear}
                          </span>
                        )}
                      </div>

                      {isVideo && (
                        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-bold shadow">
                          <Play className="w-3 h-3 fill-current" />
                          YouTube Video
                        </span>
                      )}

                      {folderMedia.length > 1 && (
                        <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-slate-900/80 rounded-md p-0.5 shadow">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveMediaToIndex(idx, idx - 1);
                            }}
                            className="p-1 text-white hover:text-amber-400 disabled:opacity-30"
                            title="Move Earlier"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === folderMedia.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveMediaToIndex(idx, idx + 1);
                            }}
                            className="p-1 text-white hover:text-amber-400 disabled:opacity-30"
                            title="Move Later"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={deletingMediaIds.has(item.id)}
                        onClick={(e) => handleDeleteMediaItem(e, item, idx)}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600 text-white opacity-90 hover:opacity-100 disabled:opacity-50 shadow"
                        title="Remove Item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Lightbox Modal for Viewing Uploaded Media */}
      {activePreviewItem && previewIndex !== null && (
        <div
          onClick={() => setPreviewIndex(null)}
          className="fixed inset-0 z-50 bg-black/90 flex flex-col justify-between p-4 sm:p-6 select-none"
        >
          {/* Top Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-4 text-white"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-400 truncate">
                {breadcrumbs[breadcrumbs.length - 1]?.name || sectionLabel}
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                Photo {previewIndex + 1} of {folderMedia.length}
                {activePreviewItem.caption ? ` • ${activePreviewItem.caption}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!activePreviewIsVideo && activePreviewItem.url && (
                <a
                  href={activePreviewItem.url}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </a>
              )}

              {activePreviewIsVideo && activePreviewItem.url && (
                <a
                  href={activePreviewItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open YouTube</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setPreviewIndex(null)}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                title="Close Preview (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Media Stage */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 flex items-center justify-center my-4 min-h-0"
          >
            {folderMedia.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setPreviewIndex(
                    (previewIndex - 1 + folderMedia.length) % folderMedia.length
                  )
                }
                className="absolute left-1 sm:left-4 z-10 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                title="Previous (Left Arrow)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {activePreviewIsVideo && activePreviewYtId ? (
              <div className="w-full max-w-4xl aspect-video rounded-xl overflow-hidden bg-black shadow-2xl">
                <iframe
                  src={`https://www.youtube.com/embed/${activePreviewYtId}?autoplay=1`}
                  title={activePreviewItem.caption || 'YouTube Video'}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <img
                src={activePreviewItem.url}
                alt={activePreviewItem.caption || 'Preview'}
                className="max-h-full max-w-full rounded-xl object-contain shadow-2xl bg-white"
              />
            )}

            {folderMedia.length > 1 && (
              <button
                type="button"
                onClick={() => setPreviewIndex((previewIndex + 1) % folderMedia.length)}
                className="absolute right-1 sm:right-4 z-10 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                title="Next (Right Arrow)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          <div className="h-2" />
        </div>
      )}
    </div>
  );
}
