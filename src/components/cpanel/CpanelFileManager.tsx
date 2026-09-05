import React, { useState } from 'react';
import { 
  Folder, 
  File, 
  FileCode, 
  FileText, 
  Plus, 
  Upload, 
  Download, 
  Trash2, 
  Edit3, 
  Lock, 
  RefreshCw, 
  Search, 
  ChevronRight, 
  Check, 
  X, 
  Save, 
  ArrowLeft,
  Archive,
  HardDrive
} from 'lucide-react';
import { CpanelAccountState, CpanelFileItem } from '../../types';
import { cpanelServiceEngine } from '../../services/cpanelServiceEngine';

interface CpanelFileManagerProps {
  state: CpanelAccountState;
  onRefresh: () => void;
}

export const CpanelFileManager: React.FC<CpanelFileManagerProps> = ({
  state,
  onRefresh,
}) => {
  const [currentPath, setCurrentPath] = useState<string>('/public_html');
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isNewFileModalOpen, setIsNewFileModalOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingFile, setEditingFile] = useState<CpanelFileItem | null>(null);
  const [editorContent, setEditorContent] = useState('');
  const [isChmodModalOpen, setIsChmodModalOpen] = useState(false);
  const [chmodFile, setChmodFile] = useState<CpanelFileItem | null>(null);
  const [chmodValue, setChmodValue] = useState('0644');
  const [isUploading, setIsUploading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Filter files in current path
  const currentFiles = state.files.filter((f) => {
    if (searchQuery) {
      return f.name.toLowerCase().includes(searchQuery.toLowerCase());
    }
    if (currentPath === '/') {
      return !f.path.slice(1).includes('/');
    }
    // Items inside this path
    const parentPath = f.path.substring(0, f.path.lastIndexOf('/')) || '/';
    return parentPath === currentPath;
  });

  const getFileIcon = (file: CpanelFileItem) => {
    if (file.isDirectory) return <Folder className="w-5 h-5 text-amber-500 fill-amber-500/20" />;
    if (file.name.endsWith('.php') || file.name.endsWith('.js') || file.name.endsWith('.ts')) {
      return <FileCode className="w-5 h-5 text-indigo-400" />;
    }
    if (file.name.endsWith('.htaccess') || file.name.endsWith('.conf') || file.name.endsWith('.json')) {
      return <FileText className="w-5 h-5 text-cyan-400" />;
    }
    if (file.name.endsWith('.zip') || file.name.endsWith('.tar.gz')) {
      return <Archive className="w-5 h-5 text-emerald-400" />;
    }
    return <File className="w-5 h-5 text-slate-400" />;
  };

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    const cleanName = newFileName.trim();
    const filePath = currentPath === '/' ? `/${cleanName}` : `${currentPath}/${cleanName}`;
    
    cpanelServiceEngine.addFile(state.serviceId, {
      name: cleanName,
      path: filePath,
      isDirectory: false,
      permissions: '0644',
      content: `/* Created on ${new Date().toUTCString()} */\n`,
    });

    setIsNewFileModalOpen(false);
    setNewFileName('');
    showToast(`File ${cleanName} created in ${currentPath}`);
    onRefresh();
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const cleanName = newFolderName.trim();
    const folderPath = currentPath === '/' ? `/${cleanName}` : `${currentPath}/${cleanName}`;

    cpanelServiceEngine.addFile(state.serviceId, {
      name: cleanName,
      path: folderPath,
      isDirectory: true,
      permissions: '0755',
    });

    setIsNewFolderModalOpen(false);
    setNewFolderName('');
    showToast(`Directory ${cleanName} created in ${currentPath}`);
    onRefresh();
  };

  const handleOpenEdit = (file: CpanelFileItem) => {
    if (file.isDirectory) return;
    setEditingFile(file);
    setEditorContent(file.content || '');
    setIsEditModalOpen(true);
  };

  const handleSaveEditor = () => {
    if (!editingFile) return;
    cpanelServiceEngine.updateFile(state.serviceId, editingFile.id, {
      content: editorContent,
    });
    setIsEditModalOpen(false);
    showToast(`Saved changes to ${editingFile.name}`);
    onRefresh();
  };

  const handleDelete = (file: CpanelFileItem) => {
    if (confirm(`Are you sure you want to permanently delete ${file.name}?`)) {
      cpanelServiceEngine.deleteFile(state.serviceId, file.id);
      showToast(`Deleted ${file.name}`);
      onRefresh();
    }
  };

  const handleOpenChmod = (file: CpanelFileItem) => {
    setChmodFile(file);
    setChmodValue(file.permissions || '0644');
    setIsChmodModalOpen(true);
  };

  const handleSaveChmod = () => {
    if (!chmodFile) return;
    cpanelServiceEngine.updateFile(state.serviceId, chmodFile.id, {
      permissions: chmodValue,
    });
    setIsChmodModalOpen(false);
    showToast(`Permissions updated to ${chmodValue} for ${chmodFile.name}`);
    onRefresh();
  };

  const handleUploadSim = () => {
    setIsUploading(true);
    setTimeout(() => {
      cpanelServiceEngine.addFile(state.serviceId, {
        name: `upload_${Date.now().toString().slice(-4)}.zip`,
        path: `${currentPath}/upload_${Date.now().toString().slice(-4)}.zip`,
        isDirectory: false,
        sizeBytes: 1024 * 512,
        permissions: '0644',
      });
      setIsUploading(false);
      showToast('File uploaded successfully to server.');
      onRefresh();
    }, 1000);
  };

  // Breadcrumbs calculation
  const pathParts = currentPath.split('/').filter(Boolean);

  return (
    <div className="space-y-4">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-orange-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
          {toastMessage}
        </div>
      )}

      {/* Header Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-orange-500/10 text-orange-500">
              <Folder className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                File Manager
              </h2>
              <p className="text-xs text-slate-400">
                Root: <code className="font-mono text-orange-500">/home/{state.cpanelUser}</code>
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsNewFileModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-3.5 h-3.5 text-blue-500" />
              <span>+ File</span>
            </button>
            <button
              onClick={() => setIsNewFolderModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-3.5 h-3.5 text-amber-500" />
              <span>+ Folder</span>
            </button>
            <button
              onClick={handleUploadSim}
              disabled={isUploading}
              className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              {isUploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{isUploading ? 'Uploading...' : 'Upload'}</span>
            </button>
            <button
              onClick={() => {
                showToast('Archive backup downloaded: public_html.zip');
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download ZIP</span>
            </button>
          </div>
        </div>

        {/* Path Breadcrumbs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs overflow-x-auto py-1">
            <button
              onClick={() => setCurrentPath('/')}
              className={`font-mono font-bold px-2 py-1 rounded-lg ${
                currentPath === '/' 
                  ? 'bg-orange-500/10 text-orange-500' 
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              /home/{state.cpanelUser}
            </button>
            {pathParts.map((part, index) => {
              const targetPath = '/' + pathParts.slice(0, index + 1).join('/');
              const isLast = index === pathParts.length - 1;
              return (
                <React.Fragment key={targetPath}>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <button
                    onClick={() => setCurrentPath(targetPath)}
                    className={`font-mono font-bold px-2 py-1 rounded-lg ${
                      isLast 
                        ? 'bg-orange-500/10 text-orange-500' 
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {part}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter current folder..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
            />
          </div>
        </div>
      </div>

      {/* File Browser Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 font-extrabold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4">Last Modified</th>
                <th className="py-3 px-4">Perms</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {/* Back to parent directory button if inside a folder */}
              {currentPath !== '/' && (
                <tr
                  onClick={() => {
                    const parent = currentPath.substring(0, currentPath.lastIndexOf('/')) || '/';
                    setCurrentPath(parent);
                  }}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-slate-500 font-bold"
                >
                  <td colSpan={5} className="py-2.5 px-4 flex items-center gap-2">
                    <ArrowLeft className="w-4 h-4 text-slate-400" />
                    <span>.. [Up to Parent Directory]</span>
                  </td>
                </tr>
              )}

              {currentFiles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    This directory is empty. Click <strong>+ File</strong> or <strong>Upload</strong> to add content.
                  </td>
                </tr>
              ) : (
                currentFiles.map((file) => (
                  <tr
                    key={file.id}
                    onClick={() => setSelectedFileId(file.id)}
                    onDoubleClick={() => {
                      if (file.isDirectory) {
                        setCurrentPath(file.path);
                      } else {
                        handleOpenEdit(file);
                      }
                    }}
                    className={`hover:bg-blue-50/50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                      selectedFileId === file.id ? 'bg-orange-500/10 dark:bg-orange-500/10' : ''
                    }`}
                  >
                    <td className="py-3 px-4 flex items-center gap-3">
                      {getFileIcon(file)}
                      <span className="font-bold text-slate-900 dark:text-white">{file.name}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 font-mono">
                      {file.isDirectory ? '--' : `${(file.sizeBytes / 1024).toFixed(1)} KB`}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {new Date(file.lastModified).toLocaleDateString()} {new Date(file.lastModified).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenChmod(file);
                        }}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-orange-500 hover:text-white transition-colors"
                      >
                        {file.permissions}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {!file.isDirectory && (
                          <button
                            onClick={() => handleOpenEdit(file)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                            title="Edit Code"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenChmod(file)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800"
                          title="Change Permissions"
                        >
                          <Lock className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(file)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: New File */}
      {isNewFileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <File className="w-5 h-5 text-blue-500" />
                Create New File
              </h3>
              <button onClick={() => setIsNewFileModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFile} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">File Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. style.css, contact.php"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  autoFocus
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Destination: <code className="font-mono text-orange-500">{currentPath}</code>
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewFileModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs rounded-xl shadow-md"
                >
                  Create File
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Folder */}
      {isNewFolderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Folder className="w-5 h-5 text-amber-500" />
                Create New Directory
              </h3>
              <button onClick={() => setIsNewFolderModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Folder Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. assets, uploads, scripts"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  autoFocus
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Destination: <code className="font-mono text-orange-500">{currentPath}</code>
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewFolderModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs rounded-xl shadow-md"
                >
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Live In-Browser Code Editor */}
      {isEditModalOpen && editingFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-5xl h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Editor Header */}
            <div className="px-6 py-3 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileCode className="w-5 h-5 text-orange-400" />
                <div>
                  <div className="font-extrabold text-sm text-white font-mono">{editingFile.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{editingFile.path}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSaveEditor}
                  className="px-4 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs shadow-md flex items-center gap-1.5 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </button>
                <button
                  onClick={() => setIsEditModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Editor Textarea */}
            <div className="flex-1 p-4 bg-slate-950 flex flex-col">
              <textarea
                value={editorContent}
                onChange={(e) => setEditorContent(e.target.value)}
                className="flex-1 w-full p-4 bg-transparent text-emerald-300 font-mono text-xs leading-relaxed focus:outline-none resize-none"
                spellCheck={false}
              />
            </div>

            {/* Editor Footer */}
            <div className="px-6 py-2 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>Lines: {editorContent.split('\n').length} | Size: {new Blob([editorContent]).size} bytes</span>
              <span className="text-emerald-400">UTF-8 • UNIX (LF)</span>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Change Permissions (chmod) */}
      {isChmodModalOpen && chmodFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-500" />
                Change Permissions
              </h3>
              <button onClick={() => setIsChmodModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <div className="font-bold text-slate-900 dark:text-white font-mono">{chmodFile.name}</div>
              <div className="text-slate-400 font-mono">{chmodFile.path}</div>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-700 dark:text-slate-300">Preset Octal Value</label>
              <div className="grid grid-cols-3 gap-2">
                {['0644', '0755', '0600', '0700', '0777', '0400'].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setChmodValue(val)}
                    className={`py-2 rounded-xl font-mono font-bold border transition-all ${
                      chmodValue === val 
                        ? 'bg-orange-600 text-white border-orange-600 shadow-md shadow-orange-600/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsChmodModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveChmod}
                className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs rounded-xl shadow-md"
              >
                Apply Permissions
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
