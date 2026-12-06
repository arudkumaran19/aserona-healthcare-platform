import React, { useState, useEffect, useCallback } from 'react';

import { Laptop, Smartphone, Globe, LogOut, CheckCircle2, AlertCircle, XCircle, RefreshCw } from 'lucide-react';

import { authApi, type UserSessionInfo } from '@/services/authApi';



interface ActiveSessionsModalProps {

  isOpen: boolean;

  onClose: () => void;

}



export function ActiveSessionsModal({ isOpen, onClose }: ActiveSessionsModalProps) {

  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [isRevoking, setIsRevoking] = useState<boolean>(false);

  const [sessions, setSessions] = useState<UserSessionInfo[] | undefined>(undefined);

  const [isLoading, setIsLoading] = useState<boolean>(true);



  const fetchSessions = useCallback(async () => {

    try {

      setIsLoading(true);

      const data = await authApi.getActiveSessions();

      setSessions(data);

    } catch {

      setSessions([]);

    } finally {

      setIsLoading(false);

    }

  }, []);



  useEffect(() => {

    if (isOpen) {

      void fetchSessions();

    }

  }, [isOpen, fetchSessions]);



  if (!isOpen) return null;



  async function handleRevokeSession(sessionId: string) {

    try {

      setIsRevoking(true);

      setActionMessage(null);

      await authApi.revokeSession(sessionId);

      setActionMessage({ type: 'success', text: 'Session successfully terminated.' });

      void fetchSessions();

    } catch (err: unknown) {

      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to revoke session.' });

    } finally {

      setIsRevoking(false);

    }

  }



  async function handleRevokeAllOther() {

    try {

      setIsRevoking(true);

      setActionMessage(null);

      const res = await authApi.revokeAllOtherSessions();

      setActionMessage({ type: 'success', text: `Terminated ${res.revokedSessionsCount} active remote sessions.` });

      void fetchSessions();

    } catch (err: unknown) {

      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to revoke all sessions.' });

    } finally {

      setIsRevoking(false);

    }

  }



  return (

    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

      <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95 duration-150">

        <div className="flex items-center justify-between border-b border-slate-200 pb-3">

          <div className="flex items-center gap-2.5">

            <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">

              <Globe size={20} />

            </div>

            <div>

              <h3 className="font-bold text-base text-slate-900">Active Device & Browser Sessions</h3>

              <p className="text-xs text-slate-500">Zero-Trust session monitoring and immediate token revocation</p>

            </div>

          </div>

          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">

            <XCircle size={20} />

          </button>

        </div>



        {actionMessage && (

          <div

            className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${

              actionMessage.type === 'success'

                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'

                : 'bg-rose-50 border-rose-200 text-rose-800'

            }`}

          >

            {actionMessage.type === 'success' ? <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" /> : <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />}

            <div>{actionMessage.text}</div>

          </div>

        )}



        <div className="flex items-center justify-between">

          <span className="text-xs font-semibold text-slate-700">

            Current Active Sessions ({sessions?.length ?? 0})

          </span>

          <button

            type="button"

            onClick={handleRevokeAllOther}

            disabled={isRevoking || !sessions?.length}

            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors shadow-2xs"

          >

            <LogOut size={13} />

            Logout from All Other Devices

          </button>

        </div>



        <div className="border border-slate-200 rounded-lg overflow-hidden max-h-72 overflow-y-auto">

          {isLoading ? (

            <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">

              <RefreshCw size={14} className="animate-spin text-teal-600" />

              Loading active sessions...

            </div>

          ) : !sessions?.length ? (

            <div className="p-8 text-center text-xs text-slate-500">No active remote sessions recorded.</div>

          ) : (

            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">

              <thead className="bg-slate-50 text-slate-600 font-semibold">

                <tr>

                  <th className="px-4 py-2.5">Device & Client</th>

                  <th className="px-4 py-2.5">IP Address</th>

                  <th className="px-4 py-2.5">Last Activity</th>

                  <th className="px-4 py-2.5 text-right">Actions</th>

                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100 text-slate-700">

                {sessions.map((s, idx) => (

                  <tr key={s.id} className="hover:bg-slate-50/60 transition-colors">

                    <td className="px-4 py-3 flex items-center gap-2.5">

                      {s.deviceInfo.toLowerCase().includes('mobile') || s.deviceInfo.toLowerCase().includes('ios') || s.deviceInfo.toLowerCase().includes('android') ? (

                        <Smartphone size={16} className="text-slate-500" />

                      ) : (

                        <Laptop size={16} className="text-slate-500" />

                      )}

                      <div>

                        <div className="flex items-center gap-1.5">

                          <span className="font-semibold text-slate-900">{s.deviceInfo}</span>

                          {idx === 0 && (

                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200">

                              Current Session

                            </span>

                          )}

                        </div>

                        <span className="text-[11px] text-slate-400 block truncate max-w-xs">{s.userAgent}</span>

                      </div>

                    </td>

                    <td className="px-4 py-3 font-mono text-slate-600">{s.ipAddress}</td>

                    <td className="px-4 py-3 text-slate-500">{new Date(s.lastActiveAt).toLocaleString()}</td>

                    <td className="px-4 py-3 text-right">

                      <button

                        type="button"

                        onClick={() => handleRevokeSession(s.id)}

                        disabled={isRevoking}

                        className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 text-slate-700 transition-colors shadow-2xs"

                      >

                        Revoke

                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          )}

        </div>



        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">

          <span>Inactivity Timeout: 60 mins | Absolute Expiry: 7 days</span>

          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700">

            Close

          </button>

        </div>

      </div>

    </div>

  );

}



