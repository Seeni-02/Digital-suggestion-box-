import { useState, useEffect, useCallback } from 'react';
import { PrivateCategory, DEPARTMENTS } from '../types';
import { addPrivateComplaint, checkPrivateComplaintRateLimit } from '../utils/storage';
import { formatCooldownTime } from '../utils/similarity';
import { containsUrlOrMedia } from '../utils/validation';
import { correctTone } from '../utils/toneAgent';
import ToneToast from './ToneToast';

interface PrivateComplaintModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string;
  collegeId: string;
  onSuccess: () => void;
}

type Step = 'select-type' | 'fill-form' | 'terms' | 'describe';

export default function PrivateComplaintModal({ isOpen, onClose, userEmail, collegeId, onSuccess }: PrivateComplaintModalProps) {
  const [step, setStep] = useState<Step>('select-type');
  const [complaintType, setComplaintType] = useState<PrivateCategory | null>(null);
  
  // Rate limit status for private complaints
  const rateLimit = checkPrivateComplaintRateLimit(userEmail);
  
  // Form data
  const [formData, setFormData] = useState({
    studentName: '',
    registerNumber: '',
    class: '',
    department: '',
    mobileNumber: '',
  });
  
  // Terms acceptance
  const [termsAccepted, setTermsAccepted] = useState(false);
  
  // Complaint description
  const [complaintText, setComplaintText] = useState('');
  
  // Form errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Tone Agent toast state
  const [showToneToast, setShowToneToast] = useState(false);
  const [toneCorrections, setToneCorrections] = useState<{ match: string; replacement: string; category: string }[]>([]);
  const [toneToxicityScore, setToneToxicityScore] = useState(0);
  const handleToneToastClose = useCallback(() => setShowToneToast(false), []);

  // Auto-correct text tone in background (debounced) — Jigsaw Tone Agent
  useEffect(() => {
    if (!complaintText.trim()) return;
    
    const handler = setTimeout(() => {
      const result = correctTone(complaintText);
      if (result.hasCorrections) {
        setComplaintText(result.correctedText);
        setToneCorrections(result.corrections.map(c => ({ match: c.match, replacement: c.replacement, category: c.category })));
        setToneToxicityScore(result.toxicityScore);
        setShowToneToast(true);
      }
    }, 800); // 800ms debounce
    
    return () => clearTimeout(handler);
  }, [complaintText]);
  
  const resetModal = () => {
    setStep('select-type');
    setComplaintType(null);
    setFormData({
      studentName: '',
      registerNumber: '',
      class: '',
      department: '',
      mobileNumber: '',
    });
    setTermsAccepted(false);
    setComplaintText('');
    setErrors({});
  };
  
  const handleClose = () => {
    resetModal();
    onClose();
  };
  
  const selectType = (type: PrivateCategory) => {
    setComplaintType(type);
    setStep('fill-form');
  };
  
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.studentName.trim()) {
      newErrors.studentName = 'Name is required';
    }
    if (!formData.registerNumber.trim()) {
      newErrors.registerNumber = 'Register number is required';
    }
    if (!formData.class.trim()) {
      newErrors.class = 'Class is required';
    }
    if (!formData.department) {
      newErrors.department = 'Department is required';
    }
    if (!formData.mobileNumber.trim()) {
      newErrors.mobileNumber = 'Mobile number is required';
    } else if (!/^[0-9]{10}$/.test(formData.mobileNumber)) {
      newErrors.mobileNumber = 'Enter valid 10-digit mobile number';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  
  const handleFormSubmit = () => {
    if (validateForm()) {
      setStep('terms');
    }
  };
  
  const handleTermsAccept = () => {
    if (termsAccepted) {
      setStep('describe');
    }
  };
  
  const handleSubmitComplaint = async () => {
    if (!complaintText.trim()) {
      setErrors({ complaintText: 'Please describe your complaint' });
      return;
    }
    
    if (!complaintType) return;

    if (containsUrlOrMedia(complaintText)) {
      setErrors({ complaintText: 'URLs, links, and media files are not allowed.' });
      return;
    }
    
    try {
      const sanitizedText = correctTone(complaintText).correctedText;

      await addPrivateComplaint({
        type: complaintType,
        text: sanitizedText.trim(),
        studentName: formData.studentName,
        registerNumber: formData.registerNumber,
        class: formData.class,
        department: formData.department,
        mobileNumber: formData.mobileNumber,
        email: userEmail,
        termsAccepted: true,
        collegeId: collegeId,
      });
      
      onSuccess();
      handleClose();
    } catch (error: unknown) {
      console.error('Error submitting private complaint:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to submit private complaint. Please check your database connection.';
      setErrors({ complaintText: errorMessage });
    }
  };
  
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleClose}
      />
      
      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-600 to-red-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Private Complaint</h2>
                <p className="text-red-100 text-sm">Urgent & Confidential</p>
              </div>
            </div>
            <button 
              onClick={handleClose}
              className="text-white/80 hover:text-white transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        
        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Rate Limit Alert */}
          {!rateLimit.allowed && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-900">
              <div className="w-10 h-10 bg-red-600 rounded-full flex items-center justify-center text-white flex-shrink-0 text-xl">
                ⏳
              </div>
              <div>
                <h4 className="font-semibold text-red-900">24-Hour Cooldown Active</h4>
                <p className="text-sm text-red-700">
                  You submitted a private complaint recently. You can submit another in{' '}
                  <span className="font-bold underline">{formatCooldownTime(rateLimit.remainingMs || 0)}</span>.
                </p>
              </div>
            </div>
          )}

          {/* Step 1: Select Type */}
          {step === 'select-type' && (
            <div className="space-y-4">
              <p className="text-gray-600 text-center mb-6">
                Select the type of complaint you want to report. Your complaint will be sent directly to the admin and kept completely confidential.
              </p>
              
              <button
                onClick={() => selectType('ragging')}
                disabled={!rateLimit.allowed}
                className="w-full p-4 border-2 border-red-200 rounded-xl hover:border-red-500 hover:bg-red-50 transition-all group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center group-hover:bg-red-200 transition-colors">
                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-gray-800 text-lg">Ragging</h3>
                    <p className="text-gray-500 text-sm">Report any form of ragging or harassment</p>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => selectType('abuse')}
                disabled={!rateLimit.allowed}
                className="w-full p-4 border-2 border-red-200 rounded-xl hover:border-red-500 hover:bg-red-50 transition-all group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center group-hover:bg-orange-200 transition-colors">
                    <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-gray-800 text-lg">Abuse</h3>
                    <p className="text-gray-500 text-sm">Report verbal, physical, or any other abuse</p>
                  </div>
                </div>
              </button>
            </div>
          )}
          
          {/* Step 2: Fill Form */}
          {step === 'fill-form' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <button onClick={() => setStep('select-type')} className="text-gray-500 hover:text-gray-700">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <span className="text-gray-600">
                  Reporting: <span className="font-semibold text-red-600 capitalize">{complaintType}</span>
                </span>
              </div>
              
              <p className="text-gray-600 text-sm mb-4">
                Please provide your details. This information is required for verification and will be kept confidential.
              </p>
              
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={formData.studentName}
                  onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent ${errors.studentName ? 'border-red-500' : 'border-gray-300'}`}
                  placeholder="Enter your full name"
                />
                {errors.studentName && <p className="text-red-500 text-xs mt-1">{errors.studentName}</p>}
              </div>
              
              {/* Register Number */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Register Number *</label>
                <input
                  type="text"
                  value={formData.registerNumber}
                  onChange={(e) => setFormData({ ...formData, registerNumber: e.target.value })}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent ${errors.registerNumber ? 'border-red-500' : 'border-gray-300'}`}
                  placeholder="Enter your register number"
                />
                {errors.registerNumber && <p className="text-red-500 text-xs mt-1">{errors.registerNumber}</p>}
              </div>
              
              {/* Class */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Class *</label>
                <input
                  type="text"
                  value={formData.class}
                  onChange={(e) => setFormData({ ...formData, class: e.target.value })}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent ${errors.class ? 'border-red-500' : 'border-gray-300'}`}
                  placeholder="e.g., II Year B.Sc CS"
                />
                {errors.class && <p className="text-red-500 text-xs mt-1">{errors.class}</p>}
              </div>
              
              {/* Department */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Department *</label>
                <select
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent ${errors.department ? 'border-red-500' : 'border-gray-300'}`}
                >
                  <option value="">Select Department</option>
                  {DEPARTMENTS.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
                {errors.department && <p className="text-red-500 text-xs mt-1">{errors.department}</p>}
              </div>
              
              {/* Mobile Number */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  value={formData.mobileNumber}
                  onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  className={`w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent ${errors.mobileNumber ? 'border-red-500' : 'border-gray-300'}`}
                  placeholder="10-digit mobile number"
                />
                {errors.mobileNumber && <p className="text-red-500 text-xs mt-1">{errors.mobileNumber}</p>}
              </div>
              
              <button
                onClick={handleFormSubmit}
                className="w-full py-3 bg-gradient-to-r from-red-600 to-red-700 text-white font-semibold rounded-lg hover:from-red-700 hover:to-red-800 transition-all mt-4"
              >
                Continue
              </button>
            </div>
          )}
          
          {/* Step 3: Terms and Conditions */}
          {step === 'terms' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <button onClick={() => setStep('fill-form')} className="text-gray-500 hover:text-gray-700">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <span className="font-semibold text-gray-800">Terms & Conditions</span>
              </div>
              
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <h4 className="font-semibold text-red-800 mb-3 flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  Important Notice
                </h4>
                
                <div className="space-y-3">
                  <div className="bg-white rounded-lg p-3 border border-red-100">
                    <p className="text-sm text-gray-700">
                      <span className="font-semibold text-red-700">Condition 1:</span> The suggestions or complaints that would be raised by me are only true and based on actual incidents.
                    </p>
                  </div>
                  
                  <div className="bg-white rounded-lg p-3 border border-red-100">
                    <p className="text-sm text-gray-700">
                      <span className="font-semibold text-red-700">Condition 2:</span> If the complaints raised by me are completely fake, I shall pay a fine amount of <span className="font-bold">₹500 (Rupees Five Hundred)</span> to the institution and also agree to face appropriate disciplinary action/punishment from the college for my fake complaints.
                    </p>
                  </div>
                </div>
              </div>
              
              <label className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl cursor-pointer hover:bg-gray-100 transition-colors">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="w-5 h-5 mt-0.5 text-red-600 border-gray-300 rounded focus:ring-red-500"
                />
                <span className="text-sm text-gray-700">
                  I have read and understood the above terms and conditions. I agree to abide by them and accept full responsibility for my complaint.
                </span>
              </label>
              
              <button
                onClick={handleTermsAccept}
                disabled={!termsAccepted}
                className={`w-full py-3 font-semibold rounded-lg transition-all ${
                  termsAccepted
                    ? 'bg-gradient-to-r from-red-600 to-red-700 text-white hover:from-red-700 hover:to-red-800'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
              >
                OK - Proceed to Describe Complaint
              </button>
            </div>
          )}
          
          {/* Step 4: Describe Complaint */}
          {step === 'describe' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <button onClick={() => setStep('terms')} className="text-gray-500 hover:text-gray-700">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <span className="font-semibold text-gray-800">Describe Your Complaint</span>
              </div>
              
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                <p className="text-sm text-amber-800">
                  <span className="font-semibold">Reporting:</span> {complaintType?.toUpperCase()} | <span className="font-semibold">From:</span> {formData.studentName}
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Describe your complaint in detail *
                </label>
                <textarea
                  value={complaintText}
                  onChange={(e) => setComplaintText(e.target.value)}
                  rows={6}
                  className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none ${errors.complaintText ? 'border-red-500' : 'border-gray-300'}`}
                  placeholder="Please provide detailed information about the incident including date, time, location, people involved, and what happened..."
                />
                {errors.complaintText && <p className="text-red-500 text-xs mt-1">{errors.complaintText}</p>}
                <p className="text-xs text-gray-500 mt-1">
                  This complaint will be sent directly to the admin only. No one else can see this.
                </p>
              </div>
              
              <button
                onClick={handleSubmitComplaint}
                className="w-full py-3 bg-gradient-to-r from-red-600 to-red-700 text-white font-semibold rounded-lg hover:from-red-700 hover:to-red-800 transition-all flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
                Submit Complaint
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tone Agent Toast Notification */}
      <ToneToast
        show={showToneToast}
        corrections={toneCorrections}
        toxicityScore={toneToxicityScore}
        onClose={handleToneToastClose}
      />
    </div>
  );
}
