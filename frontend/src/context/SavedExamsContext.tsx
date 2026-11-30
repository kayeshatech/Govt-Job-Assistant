import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { SavedApplication } from '../types/student';
import { studentService } from '../api/studentService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

interface SavedExamsContextType {
  savedApplications: SavedApplication[];
  isExamSaved: (examId: string) => boolean;
  toggleSaveExam: (examId: string) => void;
  updateApplicationStatus: (id: string, status: SavedApplication['status'], notes?: string) => void;
  removeApplication: (id: string) => void;
}

const SavedExamsContext = createContext<SavedExamsContextType | undefined>(undefined);

export const SavedExamsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const owner = user?.id;
  const [tracker, setTracker] = useState<{ owner: string; applications: SavedApplication[] }>();
  const savedApplications = tracker && tracker.owner === owner ? tracker.applications : [];

  useEffect(() => {
    if (!owner) return;
    let active = true;
    studentService.fetchSavedApplications().then((applications) => {
      if (active) setTracker({ owner, applications });
    }).catch(() => {
      if (active) setTracker({ owner, applications: [] });
    });
    return () => { active = false; };
  }, [owner]);

  const isExamSaved = (examId: string) => savedApplications.some((app) => app.examId === examId);

  const applyChange = async (action: () => Promise<SavedApplication | void>, removedId?: string) => {
    if (!owner) {
      showToast('Sign In Required', 'Sign in to track your applications.', 'info');
      return;
    }
    try {
      const result = await action();
      setTracker((current) => {
        if (current?.owner !== owner) return current;
        const remaining = current.applications.filter((app) => app.id !== (result?.id ?? removedId));
        return { owner, applications: result ? [result, ...remaining] : remaining };
      });
    } catch {
      showToast('Tracker Update Failed', 'Please try again.', 'warning');
    }
  };

  const removeApplication = (id: string) => {
    void applyChange(() => studentService.removeApplication(id), id);
  };

  const toggleSaveExam = (examId: string) => {
    const existing = savedApplications.find((app) => app.examId === examId);
    if (existing) removeApplication(existing.id);
    else void applyChange(() => studentService.saveApplication(examId));
  };

  const updateApplicationStatus: SavedExamsContextType['updateApplicationStatus'] = (id, status, notes) => {
    void applyChange(() => studentService.updateApplication(id, status, notes));
  };

  return (
    <SavedExamsContext.Provider value={{
      savedApplications,
      isExamSaved,
      toggleSaveExam,
      updateApplicationStatus,
      removeApplication,
    }}>
      {children}
    </SavedExamsContext.Provider>
  );
};

export const useSavedExams = (): SavedExamsContextType => {
  const context = useContext(SavedExamsContext);
  if (!context) throw new Error('useSavedExams must be used within a SavedExamsProvider');
  return context;
};
