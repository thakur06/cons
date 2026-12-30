import React, { useState, useEffect, useRef } from 'react';
import {
  Loader2,
  Key,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Lock,
  FileText,
  UploadCloud,
  X,
  ArrowRight,
  Clock
} from 'lucide-react';
import { shareAPI } from '../services/api';
import logo from '../assets/images/biogaseng.png';

const CARD = {
  background: '#12171F',
  border: '1px solid #1F2937',
  borderRadius: '14px',
  padding: '1.75rem',
  color: '#E5E7EB'
};

/* ─── Main SharePortalPage ────────────────────────────────────── */
const SharePortalPage = ({ token, onExit }) => {
  const [loading, setLoading] = useState(true);
  const [linkInfo, setLinkInfo] = useState(null);
  const [errorStatus, setErrorStatus] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const [step, setStep] = useState(1);

  // OTP
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState('');
  const otpRefs = useRef([]);

  // Upload
  const [files, setFiles] = useState([]);
  const [uploaderName, setUploaderName] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadedDetails, setUploadedDetails] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  // Fetch link info
  useEffect(() => {
    if (!token) return;
    const fetchInfo = async () => {
      setLoading(true);
      try {
        const res = await shareAPI.getLinkInfo(token);
        if (res.data.valid) {
          setLinkInfo(res.data);
          if (res.data.recipient_name) setUploaderName(res.data.recipient_name);
        } else {
          setErrorStatus(res.data.status);
          setErrorMessage(res.data.message || 'This upload link is no longer valid.');
          if (res.data.used_at) {
            setUploadedDetails({
              used_at: res.data.used_at,
              file_name: res.data.uploaded_file_name,
              uploaded_files: res.data.uploaded_files || [],
              project_name: res.data.project_name,
              skid_name: res.data.skid_name,
              component_name: res.data.component_name,
              format_of_record: res.data.format_of_record
            });
          }
        }
      } catch (err) {
        setErrorStatus('error');
        setErrorMessage(err.response?.data?.error || 'Invalid or expired upload link.');
      } finally {
        setLoading(false);
      }
    };
    fetchInfo();
  }, [token]);

  /* ── OTP box handlers ── */
  const handleOtpChange = (idx, val) => {
    const cleaned = val.replace(/\D/g, '').slice(0, 1);
    const next = [...otp];
    next[idx] = cleaned;
    setOtp(next);
    setOtpError('');
    if (cleaned && idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && idx > 0) otpRefs.current[idx - 1]?.focus();
    if (e.key === 'ArrowRight' && idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted) {
      const next = pasted.split('').concat(Array(6).fill('')).slice(0, 6);
      setOtp(next);
      otpRefs.current[Math.min(pasted.length, 5)]?.focus();
    }
    e.preventDefault();
  };

  const otpValue = otp.join('');

  const handleVerifyOtp = async (e) => {
    e?.preventDefault();
    if (otpValue.length < 6) {
      setOtpError('Please fill all 6 digits of the passcode.');
      return;
    }
    setVerifyingOtp(true);
    setOtpError('');
    try {
      const res = await shareAPI.verifyOtp(token, otpValue);
      if (res.data.success) setStep(2);
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to verify passcode.';
      setOtpError(msg);
      if (err.response?.status === 403 || msg.includes('locked')) {
        setErrorStatus('locked');
        setErrorMessage(msg);
      }
      // Shake OTP boxes
      otpRefs.current[0]?.parentElement?.classList?.add('shake');
      setTimeout(
        () => otpRefs.current[0]?.parentElement?.classList?.remove('shake'),
        600
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  /* ── Drag-and-drop & File Selection ── */
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(e.type === 'dragenter' || e.type === 'dragover');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleSelectedFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleSelectedFiles = (selectedList) => {
    setUploadError('');
    const allowed = ['pdf', 'docx', 'doc', 'xls', 'xlsx', 'jpg', 'jpeg', 'png', 'webp'];
    const valid = [];

    for (const f of selectedList) {
      const ext = f.name.split('.').pop().toLowerCase();
      if (!allowed.includes(ext)) {
        setUploadError(`File '${f.name}' is not supported. Allowed formats: PDF, DOCX, DOC, XLSX, XLS, JPG, PNG.`);
        return;
      }
      if (f.size > 35 * 1024 * 1024) {
        setUploadError(`File '${f.name}' exceeds the 35 MB size limit.`);
        return;
      }
      valid.push(f);
    }

    if (linkInfo?.allow_multiple === false) {
      setFiles(valid.slice(0, 1));
    } else {
      setFiles((prev) => {
        const existingNames = new Set(prev.map(p => p.name));
        const filteredNew = valid.filter(v => !existingNames.has(v.name));
        return [...prev, ...filteredNew];
      });
    }
  };

  const handleRemoveFile = (indexToRemove) => {
    setFiles((prev) => prev.filter((_, i) => i !== indexToRemove));
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!files.length) { setUploadError('Please select at least one file to upload.'); return; }
    setUploading(true);
    setUploadError('');
    setUploadProgress(0);

    const formData = new FormData();
    files.forEach(f => {
      formData.append('files', f);
    });
    formData.append('file', files[0]);
    formData.append('otp', otpValue);
    formData.append('uploader_name', uploaderName.trim() || 'Vendor / Recipient');

    try {
      const res = await shareAPI.uploadFile(token, formData, (pct) =>
        setUploadProgress(pct)
      );
      if (res.data.success) {
        setUploadedDetails({
          files: res.data.files || files.map(f => ({ original_name: f.name, file_size: f.size })),
          fileName: files.map(f => f.name).join(', '),
          fileSize: files.reduce((acc, f) => acc + f.size, 0),
          uploadedAt: new Date().toLocaleTimeString(),
          project_name: res.data.project_name || linkInfo?.project_name,
          skid_name: res.data.skid_name || linkInfo?.skid_name,
          component_name: res.data.component_name || linkInfo?.component_name,
          format_of_record: res.data.format_of_record || linkInfo?.format_of_record
        });
        setStep(3);
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Upload failed. Please try again.';
      setUploadError(msg);
      if (err.response?.status === 410 || msg.includes('already been used')) {
        setErrorStatus('used');
        setErrorMessage(msg);
      }
    } finally {
      setUploading(false);
    }
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const s = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + s[i];
  };

  // Files already submitted through this (now burned) one-time link
  const usedFiles =
    uploadedDetails?.uploaded_files && uploadedDetails.uploaded_files.length
      ? uploadedDetails.uploaded_files
      : uploadedDetails?.file_name
      ? [{ original_name: uploadedDetails.file_name, file_size: null }]
      : [];

  const statusTitle =
    errorStatus === 'used'
      ? 'Link already used'
      : errorStatus === 'expired'
      ? 'Link expired'
      : errorStatus === 'locked'
      ? 'Link locked'
      : 'Invalid link';

  /* ────────────────────────────────────────────────────────────── */
  return (
    <div style={{ minHeight: '100vh', background: '#0B0F14', display: 'flex', flexDirection: 'column' }}>
      {/* ── Slim top branding ── */}
      <header style={{ padding: '1.1rem 1.5rem' }}>
        <img
          src={logo}
          alt="Biogas Engineering"
          style={{ height: '26px', width: 'auto', display: 'block' }}
        />
      </header>

      {/* ── Main ── */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem 1.25rem 2.5rem'
        }}
      >
        <div style={{ width: '100%', maxWidth: '460px' }}>

          {/* ── Loading ── */}
          {loading && (
            <div style={{ ...CARD, textAlign: 'center', padding: '3rem 1.75rem' }}>
              <Loader2 size={26} className="spin-glow" color="#10B981" />
              <p style={{ marginTop: '0.9rem', color: '#9CA3AF', fontSize: '0.8rem' }}>
                Verifying link…
              </p>
            </div>
          )}

          {/* ── Error / Expired / Used ── */}
          {!loading && errorStatus && (
            <div style={{ ...CARD, textAlign: 'center' }}>
              <div style={{ color: errorStatus === 'used' ? '#10B981' : '#EF4444', marginBottom: '0.75rem' }}>
                {errorStatus === 'used' ? <CheckCircle2 size={40} /> : <ShieldAlert size={40} />}
              </div>

              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#F3F4F6', marginBottom: '0.45rem' }}>
                {statusTitle}
              </h2>

              <p style={{ color: '#9CA3AF', fontSize: '0.8rem', lineHeight: 1.6, marginBottom: errorStatus === 'used' && uploadedDetails?.used_at ? '1.1rem' : 0 }}>
                {errorMessage}
              </p>

              {errorStatus === 'used' && uploadedDetails?.used_at && (
                <div style={{ borderTop: '1px solid #1F2937', paddingTop: '1rem', textAlign: 'left' }}>
                  <div style={{ fontSize: '0.78rem', color: '#6B7280', marginBottom: usedFiles.length ? '0.6rem' : 0 }}>
                    {new Date(uploadedDetails.used_at).toLocaleString()}
                  </div>
                  {usedFiles.map((f, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.3rem 0', fontSize: '0.82rem' }}>
                      <FileText size={14} color="#10B981" style={{ flexShrink: 0 }} />
                      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#E5E7EB' }}>
                        {f.original_name}
                      </span>
                      {f.file_size != null && (
                        <span style={{ color: '#6B7280', fontSize: '0.74rem', flexShrink: 0 }}>
                          {formatBytes(f.file_size)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: '#6B7280', fontSize: '0.78rem', marginTop: '1.25rem' }}>
                <Lock size={12} /> This single-use link has been permanently burned.
              </div>
            </div>
          )}

          {/* ── Step 3: Success ── */}
          {!loading && !errorStatus && step === 3 && (
            <div style={{ ...CARD, textAlign: 'center' }}>
              <CheckCircle2 size={42} color="#10B981" />

              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#F3F4F6', margin: '0.5rem 0 0.35rem' }}>
                Upload complete
              </h2>
              <p style={{ color: '#9CA3AF', fontSize: '0.8rem', lineHeight: 1.6, marginBottom: '1.1rem' }}>
                {uploadedDetails?.component_name
                  ? `Submitted and attached to ${uploadedDetails.skid_name || 'Skid'} › ${uploadedDetails.component_name}.`
                  : 'Your document has been securely stored.'}
              </p>

              <div style={{ display: 'grid', gap: '0.4rem', textAlign: 'left', marginBottom: '1.25rem' }}>
                {(uploadedDetails?.files && uploadedDetails.files.length ? uploadedDetails.files : []).map((uf, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0E1319', border: '1px solid #1F2937', borderRadius: '8px', padding: '0.5rem 0.6rem', fontSize: '0.84rem' }}>
                    <FileText size={15} color="#10B981" style={{ flexShrink: 0 }} />
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#E5E7EB' }}>
                      {uf.original_name}
                    </span>
                    <span style={{ color: '#6B7280', fontSize: '0.74rem', flexShrink: 0 }}>
                      {formatBytes(uf.file_size)}
                    </span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#6B7280', fontSize: '0.78rem', textAlign: 'left' }}>
                <Lock size={12} style={{ flexShrink: 0 }} /> This link and passcode are now deactivated.
              </div>
            </div>
          )}

          {/* ── Active Workflow (Steps 1 & 2) ── */}
          {!loading && !errorStatus && step < 3 && (
            <div style={CARD}>
              {/* Request meta */}
              <div style={{ marginBottom: '1.1rem' }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#10B981', marginBottom: '0.3rem' }}>
                  Document request
                </div>
                <h1 style={{ fontSize: '1.02rem', fontWeight: 700, color: '#F3F4F6', margin: '0 0 0.3rem', lineHeight: 1.3 }}>
                  {linkInfo?.title || 'Secure upload'}
                </h1>
                <p style={{ fontSize: '0.76rem', color: '#9CA3AF', margin: 0 }}>
                  Requested by <strong style={{ color: '#E5E7EB' }}>{linkInfo?.creator_name}</strong>
                  {linkInfo?.recipient_name && (
                    <> for <strong style={{ color: '#E5E7EB' }}>{linkInfo.recipient_name}</strong></>
                  )}
                </p>
                {linkInfo?.expires_at && (
                  <p style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.7rem', color: '#6B7280', margin: '0.35rem 0 0' }}>
                    <Clock size={11} /> Expires {new Date(linkInfo.expires_at).toLocaleDateString()}
                  </p>
                )}
              </div>

              {/* Component spec */}
              {linkInfo?.component_name && (
                <div style={{ background: '#0E1319', border: '1px solid #1F2937', borderRadius: '10px', padding: '0.75rem 0.9rem', marginBottom: '1.1rem', fontSize: '0.74rem' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem 1rem', color: '#9CA3AF', marginBottom: '0.45rem' }}>
                    <span>Project: <strong style={{ color: '#E5E7EB' }}>{linkInfo.project_name || '-'}</strong></span>
                    <span>Skid: <strong style={{ color: '#E5E7EB' }}>{linkInfo.skid_name || '-'}</strong></span>
                    <span>Component: <strong style={{ color: '#E5E7EB' }}>{linkInfo.component_name}</strong></span>
                  </div>
                  <div style={{ color: '#9CA3AF' }}>
                    Required format: <strong style={{ color: '#E5E7EB' }}>{linkInfo.format_of_record || 'Test Report / Compliance Certificate'}</strong>
                  </div>
                  {linkInfo.component_details && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem 1rem', color: '#6B7280', marginTop: '0.5rem' }}>
                      {linkInfo.component_details.check_requirement && (
                        <span>Checking: <strong style={{ color: '#9CA3AF' }}>{linkInfo.component_details.check_requirement}</strong></span>
                      )}
                      {linkInfo.component_details.ref_document && (
                        <span>Ref: <strong style={{ color: '#9CA3AF' }}>{linkInfo.component_details.ref_document}</strong></span>
                      )}
                      {linkInfo.component_details.characteristics && (
                        <span>Characteristics: <strong style={{ color: '#9CA3AF' }}>{linkInfo.component_details.characteristics}</strong></span>
                      )}
                      {linkInfo.component_details.quantum_check && (
                        <span>Quantum: <strong style={{ color: '#9CA3AF' }}>{linkInfo.component_details.quantum_check}</strong></span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {linkInfo?.notes && (
                <p style={{ fontSize: '0.76rem', color: '#9CA3AF', lineHeight: 1.6, margin: '0 0 1.1rem' }}>
                  <strong style={{ color: '#E5E7EB' }}>Instructions: </strong>{linkInfo.notes}
                </p>
              )}

              <div style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#6B7280', marginBottom: '0.8rem' }}>
                Step {step} of 2 · {step === 1 ? 'Verify passcode' : 'Upload file'}
              </div>

              {/* ── STEP 1: OTP ── */}
              {step === 1 && (
                <form onSubmit={handleVerifyOtp}>
                  <div style={{ textAlign: 'center', marginBottom: '1.1rem' }}>
                    <Key size={20} color="#10B981" style={{ marginBottom: '0.4rem' }} />
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#F3F4F6', margin: '0 0 0.2rem' }}>
                      Enter one-time passcode
                    </h3>
                    <p style={{ color: '#9CA3AF', fontSize: '0.76rem', margin: 0 }}>
                      6-digit code provided by the requester
                    </p>
                  </div>

                  <div className="otp-boxes" onPaste={handleOtpPaste}>
                    {otp.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => (otpRefs.current[idx] = el)}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        className={`otp-box ${digit ? 'otp-box-filled' : ''} ${otpError ? 'otp-box-error' : ''}`}
                        autoFocus={idx === 0}
                      />
                    ))}
                  </div>

                  {otpError && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: '#F87171', fontSize: '0.76rem', marginTop: '0.8rem' }}>
                      <AlertCircle size={13} /> {otpError}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={verifyingOtp || otpValue.length < 6}
                    style={{ width: '100%', justifyContent: 'center', marginTop: '1.1rem' }}
                  >
                    {verifyingOtp ? (
                      <><Loader2 size={15} className="spin" /> Verifying…</>
                    ) : (
                      <>Unlock <ArrowRight size={14} /></>
                    )}
                  </button>
                </form>
              )}

              {/* ── STEP 2: Upload ── */}
              {step === 2 && (
                <form onSubmit={handleUpload}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', fontSize: '0.78rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#10B981', fontWeight: 600 }}>
                      <CheckCircle2 size={14} /> Passcode verified
                    </span>
                    <button
                      type="button"
                      onClick={() => { setStep(1); }}
                      style={{ background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer', fontSize: '0.76rem', textDecoration: 'underline' }}
                    >
                      Change
                    </button>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', fontSize: '0.74rem', color: '#9CA3AF', marginBottom: '0.35rem' }}>
                      Your name / organization (optional)
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="e.g. John Doe / Acme Corp"
                      value={uploaderName}
                      onChange={(e) => setUploaderName(e.target.value)}
                    />
                  </div>

                  <div
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    onClick={() => document.getElementById('spp-file-input').click()}
                    style={{
                      border: `1px dashed ${dragActive ? '#10B981' : '#2A3441'}`,
                      borderRadius: '10px',
                      padding: '1.5rem 1rem',
                      textAlign: 'center',
                      cursor: 'pointer',
                      background: dragActive ? 'rgba(16,185,129,0.06)' : '#0E1319'
                    }}
                  >
                    <input
                      id="spp-file-input"
                      type="file"
                      multiple={linkInfo?.allow_multiple !== false}
                      accept=".pdf,.docx,.doc,.xlsx,.xls,.jpg,.jpeg,.png,.webp"
                      onChange={(e) => e.target.files && handleSelectedFiles(Array.from(e.target.files))}
                      style={{ display: 'none' }}
                    />
                    <UploadCloud size={24} color="#10B981" />
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#E5E7EB', marginTop: '0.45rem' }}>
                      {files.length > 0 ? 'Add more files' : 'Click to browse or drop files'}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#6B7280', marginTop: '0.2rem' }}>
                      PDF, DOCX, XLSX, JPG, PNG — max 35 MB
                    </div>
                  </div>

                  {files.length > 0 && (
                    <div style={{ marginTop: '0.85rem' }}>
                      {files.map((f, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0E1319', border: '1px solid #1F2937', borderRadius: '8px', padding: '0.45rem 0.6rem', marginBottom: '0.35rem', fontSize: '0.82rem' }}>
                          <FileText size={14} color="#10B981" style={{ flexShrink: 0 }} />
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#E5E7EB' }}>
                            {f.name}
                          </span>
                          <span style={{ color: '#6B7280', fontSize: '0.72rem', flexShrink: 0 }}>
                            {formatBytes(f.size)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleRemoveFile(i); }}
                            style={{ background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer', display: 'flex', padding: 0 }}
                            title="Remove file"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {uploadError && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#F87171', fontSize: '0.8rem', marginTop: '0.75rem' }}>
                      <AlertCircle size={14} /> {uploadError}
                    </div>
                  )}

                  {uploading && (
                    <div style={{ marginTop: '0.9rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: '#9CA3AF', marginBottom: '0.35rem' }}>
                        <span>Uploading…</span>
                        <span style={{ color: '#E5E7EB', fontWeight: 700 }}>{uploadProgress}%</span>
                      </div>
                      <div style={{ height: '5px', background: '#1F2937', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${uploadProgress}%`, background: '#10B981', borderRadius: '3px', transition: 'width 0.2s ease' }} />
                      </div>
                    </div>
                  )}

                  <p style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', color: '#6B7280', fontSize: '0.74rem', lineHeight: 1.5, marginTop: '1rem' }}>
                    <AlertCircle size={13} style={{ flexShrink: 0, marginTop: '2px' }} />
                    This link can only be used once. After upload it will be permanently sealed and recorded.
                  </p>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={uploading || files.length === 0}
                    style={{ width: '100%', justifyContent: 'center', marginTop: '0.85rem' }}
                  >
                    {uploading ? (
                      <><Loader2 size={16} className="spin" /> Uploading…</>
                    ) : (
                      <>Upload {files.length > 0 ? `${files.length} file${files.length > 1 ? 's' : ''}` : 'files'}</>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default SharePortalPage;
