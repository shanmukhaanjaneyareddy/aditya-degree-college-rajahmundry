import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { supabase, isSupabaseConfigured } from '../config/firebase';
import { deleteMediaFromCloud } from '../config/cloudinary';

const CollegeDataContext = createContext(null);

const CACHE_KEY = 'aditya_supabase_portal_cache_v2';

const DEFAULT_DEVELOPMENT_TEAM = {
  faculty: [
    {
      id: 'fac-saroja',
      name: 'P. SAROJA',
      role: 'Project Advisor',
      department: 'Principal',
      college: 'Aditya Degree College, Rajahmundry Autonomous',
      initials: 'PS',
      photo: '/faculty-saroja.jpg',
      message: '',
    },
    {
      id: 'fac-manikanta',
      name: 'P. MANIKANTA',
      role: 'Project Guide',
      department: 'Computer Science Faculty',
      college: 'Aditya Degree College, Rajahmundry Autonomous',
      initials: 'PM',
      photo: '/faculty-manikanta.png',
      message: '',
    },
  ],
  students: [
    {
      id: 'stu-shanmukh',
      name: 'SHANMUKH NALLAMILLI',
      role: 'Team Lead & Database/Deployment',
      section: 'B.Sc-AIR-A',
      college: 'Aditya Degree College, Rajahmundry Autonomous',
      initials: 'SN',
      photo: '/shanmukh.jpg',
      portfolioUrl: '',
    },
    {
      id: 'stu-hariram',
      name: 'K.S.V. HARIRAM',
      role: 'Admin Dashboard & Folder Controls',
      section: 'B.Sc-AIR-A',
      college: 'Aditya Degree College, Rajahmundry Autonomous',
      initials: 'KH',
      photo: '/hariram.jpg',
      portfolioUrl: '',
    },
    {
      id: 'stu-karthikeya',
      name: 'V.S.G. KARTHIKEYA',
      role: 'Public Website & UI Design',
      section: 'B.Sc-CS-A',
      college: 'Aditya Degree College, Rajahmundry Autonomous',
      initials: 'VK',
      photo: '/karthikeya.jpg',
      portfolioUrl: '',
    },
    {
      id: 'stu-nandini',
      name: 'P. NANDINI',
      role: 'Gallery & YouTube Integration',
      section: 'B.Sc-CS-A',
      college: 'Aditya Degree College, Rajahmundry Autonomous',
      initials: 'PN',
      photo: '/nandini.jpg',
      portfolioUrl: '',
    },
    {
      id: 'stu-jainulabdin',
      name: 'Sd. JAINULABDIN',
      role: 'Placements & Bulk Data Upload',
      section: 'B.Sc-CS-A',
      college: 'Aditya Degree College, Rajahmundry Autonomous',
      initials: 'SJ',
      photo: '/jainulabdin.jpg',
      portfolioUrl: '',
    },
  ],
};

const DEFAULT_DATA = {
  droneVideo: {
    url: '',
    title: 'Welcome to Aditya Degree College Rajahmundry Autonomous',
    subtitle: 'Empowering Future Innovators & Leaders through Excellence in Education',
  },
  announcementPopup: {
    imageUrl: '',
    isActive: true,
    updatedAt: '',
  },
  topPackagesConfig: {
    mode: 'all_time',
    selectedAcademicYear: '2025-2026',
  },
  management: [
    { id: 'mgmt-1', role: 'Chairman', name: 'Dr. N. Sesha Reddy', qualification: '', message: '', photo: '' },
    { id: 'mgmt-2', role: 'Secretary', name: 'Sri N. Krishna Deepak Reddy', qualification: '', message: '', photo: '' },
    { id: 'mgmt-3', role: 'Director', name: 'Smt. N. Suguna Reddy', qualification: '', message: '', photo: '' },
    { id: 'mgmt-4', role: 'Academic Director', name: 'Dr. B. E. V. L. Naidu', qualification: '', message: '', photo: '' },
    { id: 'mgmt-5', role: 'Principal', name: 'Dr. B. E. V. L. Naidu', qualification: '', message: '', photo: '' },
    { id: 'mgmt-6', role: 'Vice Principal', name: 'Vice Principal', qualification: '', message: '', photo: '' },
  ],
  developmentTeam: DEFAULT_DEVELOPMENT_TEAM,
  academicYears: ['2025-2026', '2024-2025', '2023-2024'],
  placementYears: ['2026', '2025', '2024'],
  folders: [],
  mediaItems: [],
  placements: [],
};

const mergeDevelopmentTeam = (rawTeam) => {
  const savedFaculty = Array.isArray(rawTeam?.faculty) ? rawTeam.faculty : [];
  const savedStudents = Array.isArray(rawTeam?.students) ? rawTeam.students : [];

  return {
    faculty: DEFAULT_DEVELOPMENT_TEAM.faculty.map((def) => {
      const match = savedFaculty.find((f) => f.id === def.id || f.name === def.name);
      return {
        ...def,
        message: typeof match?.message === 'string' ? match.message : def.message,
      };
    }),
    students: DEFAULT_DEVELOPMENT_TEAM.students.map((def) => {
      const match = savedStudents.find((s) => s.id === def.id || s.name === def.name);
      return {
        ...def,
        portfolioUrl:
          typeof match?.portfolioUrl === 'string' ? match.portfolioUrl : def.portfolioUrl,
      };
    }),
  };
};

const mergeWithDefaults = (raw) => {
  if (!raw || typeof raw !== 'object') return DEFAULT_DATA;
  return {
    ...DEFAULT_DATA,
    ...raw,
    droneVideo: {
      ...DEFAULT_DATA.droneVideo,
      ...(raw.droneVideo || {}),
      url: raw.droneVideo?.url || raw.droneVideoUrl || '',
    },
    announcementPopup: {
      ...DEFAULT_DATA.announcementPopup,
      ...(raw.announcementPopup || {}),
    },
    topPackagesConfig: {
      ...DEFAULT_DATA.topPackagesConfig,
      ...(raw.topPackagesConfig || {}),
    },
    management: Array.isArray(raw.management)
      ? raw.management
      : DEFAULT_DATA.management,
    developmentTeam: mergeDevelopmentTeam(raw.developmentTeam),
    academicYears: Array.isArray(raw.academicYears)
      ? raw.academicYears
      : DEFAULT_DATA.academicYears,
    placementYears: Array.isArray(raw.placementYears)
      ? raw.placementYears
      : DEFAULT_DATA.placementYears,
    folders: Array.isArray(raw.folders) ? raw.folders : [],
    mediaItems: Array.isArray(raw.mediaItems) ? raw.mediaItems : [],
    placements: Array.isArray(raw.placements) ? raw.placements : [],
  };
};

export const CollegeDataProvider = ({ children }) => {
  const [data, setData] = useState(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      return cached ? mergeWithDefaults(JSON.parse(cached)) : DEFAULT_DATA;
    } catch {
      return DEFAULT_DATA;
    }
  });

  const dataRef = useRef(data);
  dataRef.current = data;

  const saveQueueRef = useRef(Promise.resolve());
  const pendingWritesRef = useRef(0);

  const [isLoading, setIsLoading] = useState(true);

  const fetchPortalData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setIsLoading(false);
      return;
    }

    try {
      const { data: row, error } = await supabase
        .from('college_portal_state')
        .select('data')
        .eq('id', 1)
        .maybeSingle();

      if (!error && row?.data && pendingWritesRef.current === 0) {
        const merged = mergeWithDefaults(row.data);
        dataRef.current = merged;
        setData(merged);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch (err) {
      console.error('Error fetching college data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPortalData();

    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel('college_portal_realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'college_portal_state',
          filter: 'id=eq.1',
        },
        (payload) => {
          if (pendingWritesRef.current > 0) return;

          if (payload.new?.data) {
            const updated = mergeWithDefaults(payload.new.data);
            dataRef.current = updated;
            setData(updated);
            try {
              localStorage.setItem(CACHE_KEY, JSON.stringify(updated));
            } catch {
              // Ignore storage quota errors
            }
          }
        }
      )
      .subscribe();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && pendingWritesRef.current === 0) {
        fetchPortalData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchPortalData]);

  const persistNextData = useCallback((updater) => {
    const prev = dataRef.current;
    const computedNext = mergeWithDefaults(
      typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
    );

    dataRef.current = computedNext;
    setData(computedNext);

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(computedNext));
    } catch (e) {
      console.warn('Cache write failed:', e);
    }

    if (!isSupabaseConfigured || !supabase) return Promise.resolve();

    pendingWritesRef.current += 1;

    const task = saveQueueRef.current
      .catch(() => {})
      .then(async () => {
        try {
          const { error } = await supabase
            .from('college_portal_state')
            .upsert(
              {
                id: 1,
                data: dataRef.current,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'id' }
            );

          if (error) {
            console.error('Failed to sync changes to Supabase:', error);
            throw error;
          }
        } finally {
          pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
        }
      });

    saveQueueRef.current = task;
    return task;
  }, []);

  const updateDroneVideo = (droneVideoUpdates) =>
    persistNextData((prev) => ({
      ...prev,
      droneVideo: { ...prev.droneVideo, ...droneVideoUpdates },
    }));

  const updateAnnouncementPopup = (popupUpdates) => {
    const prevUrl = dataRef.current.announcementPopup?.imageUrl;
    if (
      prevUrl &&
      Object.prototype.hasOwnProperty.call(popupUpdates, 'imageUrl') &&
      popupUpdates.imageUrl !== prevUrl
    ) {
      deleteMediaFromCloud(prevUrl);
    }

    return persistNextData((prev) => ({
      ...prev,
      announcementPopup: {
        ...prev.announcementPopup,
        ...popupUpdates,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const updateTopPackagesConfig = (configUpdates) =>
    persistNextData((prev) => ({
      ...prev,
      topPackagesConfig: { ...prev.topPackagesConfig, ...configUpdates },
    }));

  const updateManagementMember = (id, updates) => {
    const target = dataRef.current.management.find((m) => m.id === id);
    if (
      target?.photo &&
      Object.prototype.hasOwnProperty.call(updates, 'photo') &&
      updates.photo !== target.photo
    ) {
      deleteMediaFromCloud(target.photo);
    }

    return persistNextData((prev) => ({
      ...prev,
      management: prev.management.map((m) => (m.id === id ? { ...m, ...updates } : m)),
    }));
  };

  const addManagementMember = (member) => {
    const newMember = {
      id: `mgmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: member.role?.trim() || 'Leadership Member',
      name: member.name?.trim() || '',
      qualification: member.qualification?.trim() || '',
      message: member.message?.trim() || '',
      photo: member.photo || '',
    };
    return persistNextData((prev) => ({
      ...prev,
      management: [...prev.management, newMember],
    }));
  };

  const deleteManagementMember = (id) => {
    const target = dataRef.current.management.find((m) => m.id === id);
    if (target?.photo) {
      deleteMediaFromCloud(target.photo);
    }

    return persistNextData((prev) => ({
      ...prev,
      management: prev.management.filter((m) => m.id !== id),
    }));
  };

  const updateFacultyMentorMessage = (id, message) =>
    persistNextData((prev) => ({
      ...prev,
      developmentTeam: {
        ...prev.developmentTeam,
        faculty: prev.developmentTeam.faculty.map((f) =>
          f.id === id ? { ...f, message: String(message ?? '').trim() } : f
        ),
      },
    }));

  const updateStudentPortfolioUrl = (id, portfolioUrl) =>
    persistNextData((prev) => ({
      ...prev,
      developmentTeam: {
        ...prev.developmentTeam,
        students: prev.developmentTeam.students.map((s) =>
          s.id === id ? { ...s, portfolioUrl: String(portfolioUrl ?? '').trim() } : s
        ),
      },
    }));

  const addAcademicYear = (year) => {
    const trimmed = year.trim();
    if (!trimmed) return;
    return persistNextData((prev) => ({
      ...prev,
      academicYears: prev.academicYears.includes(trimmed)
        ? prev.academicYears
        : [trimmed, ...prev.academicYears],
    }));
  };

  const editAcademicYear = (oldYear, newYear) => {
    const trimmed = newYear.trim();
    if (!trimmed) return;
    return persistNextData((prev) => ({
      ...prev,
      academicYears: prev.academicYears.map((y) => (y === oldYear ? trimmed : y)),
      folders: prev.folders.map((f) =>
        f.academicYear === oldYear ? { ...f, academicYear: trimmed } : f
      ),
      placements: prev.placements.map((p) =>
        p.academicYear === oldYear ? { ...p, academicYear: trimmed } : p
      ),
    }));
  };

  const deleteAcademicYear = (year) =>
    persistNextData((prev) => ({
      ...prev,
      academicYears: prev.academicYears.filter((y) => y !== year),
    }));

  const addFolder = (folderObj) => {
    return persistNextData((prev) => {
      const siblingOrders = prev.folders
        .filter(
          (f) =>
            f.section === folderObj.section &&
            (f.parentId || null) === (folderObj.parentId || null)
        )
        .map((f, idx) => (typeof f.order === 'number' ? f.order : idx));
      const nextOrder =
        siblingOrders.length > 0 ? Math.max(...siblingOrders) + 1 : 0;

      const newFolder = {
        id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        order: nextOrder,
        ...folderObj,
      };

      return {
        ...prev,
        folders: [...prev.folders, newFolder],
      };
    });
  };

  const renameFolder = (folderId, newName) => {
    const trimmed = String(newName || '').trim();
    if (!trimmed) return;
    return persistNextData((prev) => ({
      ...prev,
      folders: prev.folders.map((f) =>
        f.id === folderId ? { ...f, name: trimmed } : f
      ),
    }));
  };

  const reorderFolders = (orderedFolderIds) => {
    const orderMap = new Map(orderedFolderIds.map((id, idx) => [id, idx]));
    return persistNextData((prev) => ({
      ...prev,
      folders: prev.folders.map((f) =>
        orderMap.has(f.id) ? { ...f, order: orderMap.get(f.id) } : f
      ),
    }));
  };

  const deleteFolder = (folderId) => {
    const idsToDelete = new Set([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of dataRef.current.folders) {
        if (f.parentId && idsToDelete.has(f.parentId) && !idsToDelete.has(f.id)) {
          idsToDelete.add(f.id);
          added = true;
        }
      }
    }

    dataRef.current.mediaItems
      .filter((m) => idsToDelete.has(m.folderId))
      .forEach((m) => {
        if (m.url) deleteMediaFromCloud(m.url);
      });

    return persistNextData((prev) => ({
      ...prev,
      folders: prev.folders.filter((f) => !idsToDelete.has(f.id)),
      mediaItems: prev.mediaItems.filter((m) => !idsToDelete.has(m.folderId)),
    }));
  };

  const addMediaItems = (items) => {
    return persistNextData((prev) => {
      const targetFolderIds = new Set(items.map((i) => i.folderId));
      const minOrderByFolder = new Map();

      targetFolderIds.forEach((fId) => {
        const existingOrders = prev.mediaItems
          .filter((m) => m.folderId === fId)
          .map((m, idx) => (typeof m.order === 'number' ? m.order : idx));
        minOrderByFolder.set(
          fId,
          existingOrders.length > 0 ? Math.min(...existingOrders) : 0
        );
      });

      const stamped = items.map((item, idx) => {
        const baseMin = minOrderByFolder.get(item.folderId) ?? 0;
        return {
          ...item,
          id:
            item.id ||
            `media-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          uploadedAt: item.uploadedAt || new Date().toISOString(),
          order: baseMin - items.length + idx,
        };
      });

      return {
        ...prev,
        mediaItems: [...stamped, ...prev.mediaItems],
      };
    });
  };

  const reorderMediaItems = (orderedMediaIds) => {
    const orderMap = new Map(orderedMediaIds.map((id, idx) => [id, idx]));
    return persistNextData((prev) => ({
      ...prev,
      mediaItems: prev.mediaItems.map((m) =>
        orderMap.has(m.id) ? { ...m, order: orderMap.get(m.id) } : m
      ),
    }));
  };

  const deleteMediaItem = (mediaId) => {
    const target = dataRef.current.mediaItems.find((m) => m.id === mediaId);
    if (target?.url) {
      deleteMediaFromCloud(target.url);
    }

    return persistNextData((prev) => ({
      ...prev,
      mediaItems: prev.mediaItems.filter((m) => m.id !== mediaId),
    }));
  };

  const addPlacementYear = (year) => {
    const trimmed = year.trim();
    if (!trimmed) return;
    return persistNextData((prev) => ({
      ...prev,
      placementYears: prev.placementYears.includes(trimmed)
        ? prev.placementYears
        : [trimmed, ...prev.placementYears],
    }));
  };

  const editPlacementYear = (oldYear, newYear) => {
    const trimmed = newYear.trim();
    if (!trimmed) return;
    return persistNextData((prev) => ({
      ...prev,
      placementYears: prev.placementYears.map((y) => (y === oldYear ? trimmed : y)),
      placements: prev.placements.map((p) =>
        p.placementYear === oldYear ? { ...p, placementYear: trimmed } : p
      ),
    }));
  };

  const deletePlacementYear = (year) =>
    persistNextData((prev) => ({
      ...prev,
      placementYears: prev.placementYears.filter((y) => y !== year),
    }));

  const addPlacementRecord = (record) => {
    const newRecord = {
      id: `plc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      ...record,
    };
    return persistNextData((prev) => ({
      ...prev,
      placements: [newRecord, ...prev.placements],
    }));
  };

  const updatePlacementRecord = (id, updates) => {
    const target = dataRef.current.placements.find((p) => p.id === id);
    if (
      target?.photo &&
      Object.prototype.hasOwnProperty.call(updates, 'photo') &&
      updates.photo !== target.photo
    ) {
      deleteMediaFromCloud(target.photo);
    }

    return persistNextData((prev) => ({
      ...prev,
      placements: prev.placements.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    }));
  };

  const deletePlacementRecord = (id) => {
    const target = dataRef.current.placements.find((p) => p.id === id);
    if (target?.photo) {
      deleteMediaFromCloud(target.photo);
    }

    return persistNextData((prev) => ({
      ...prev,
      placements: prev.placements.filter((p) => p.id !== id),
    }));
  };

  const bulkImportPlacements = (records) =>
    persistNextData((prev) => {
      const updatedPlacementYears = [...prev.placementYears];
      const updatedAcademicYears = [...prev.academicYears];
      const stampedRecords = [];

      records.forEach((rec, idx) => {
        const pYear = String(rec.placementYear || '').trim();
        const aYear = String(rec.academicYear || '').trim();

        if (pYear && !updatedPlacementYears.includes(pYear)) {
          updatedPlacementYears.unshift(pYear);
        }
        if (aYear && !updatedAcademicYears.includes(aYear)) {
          updatedAcademicYears.unshift(aYear);
        }

        stampedRecords.push({
          id: `plc-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: new Date().toISOString(),
          studentName: rec.studentName || '',
          fatherName: rec.fatherName || '',
          gmail: rec.gmail || '',
          company: rec.company || '',
          packageLpa: rec.packageLpa ?? '',
          branch: rec.branch || '',
          placementYear: pYear,
          academicYear: aYear,
          photoId: rec.photoId || '',
          photo: rec.photo || '',
        });
      });

      return {
        ...prev,
        placementYears: updatedPlacementYears,
        academicYears: updatedAcademicYears,
        placements: [...stampedRecords, ...prev.placements],
      };
    });

  return (
    <CollegeDataContext.Provider
      value={{
        data,
        isLoading,
        refreshCollegeData: fetchPortalData,
        updateDroneVideo,
        updateAnnouncementPopup,
        updateTopPackagesConfig,
        updateManagementMember,
        addManagementMember,
        deleteManagementMember,
        updateFacultyMentorMessage,
        updateStudentPortfolioUrl,
        addAcademicYear,
        editAcademicYear,
        deleteAcademicYear,
        addFolder,
        renameFolder,
        reorderFolders,
        deleteFolder,
        addMediaItems,
        reorderMediaItems,
        deleteMediaItem,
        addPlacementYear,
        editPlacementYear,
        deletePlacementYear,
        addPlacementRecord,
        updatePlacementRecord,
        deletePlacementRecord,
        bulkImportPlacements,
      }}
    >
      {children}
    </CollegeDataContext.Provider>
  );
};

export const useCollegeData = () => {
  const ctx = useContext(CollegeDataContext);
  if (!ctx) throw new Error('useCollegeData must be used inside CollegeDataProvider');
  return ctx;
};