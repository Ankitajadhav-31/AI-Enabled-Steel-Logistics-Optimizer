import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ship, ArrowLeft, Mail, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const navigate = useNavigate();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!email) {
            setError('Email is required');
            return;
        }

        if (!emailRegex.test(email.trim())) {
            setError('Please enter a valid email address');
            return;
        }

        setLoading(true);

        try {
            await api.post('/auth/forgot-password', {
                email: email.trim().toLowerCase()
            });

            setSubmitted(true);
            toast.success('OTP sent to your email!');
        } catch (err) {
            // Don't reveal if email exists - show success anyway for security
            setSubmitted(true);
            toast.success('If the email exists, an OTP has been sent');
        } finally {
            setLoading(false);
        }
    };

    const handleContinue = () => {
        navigate('/reset-password', {
            state: { email: email.trim().toLowerCase() }
        });
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e3a8a] to-[#3b82f6] flex items-center justify-center p-4 sm:p-6 md:p-8">
            <div className="w-full max-w-md">
                {/* Header */}
                <div className="text-center mb-6 sm:mb-8">
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2 text-white/80 hover:text-white text-sm mb-4 sm:mb-6 transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to Home
                    </Link>

                    <div className="flex items-center justify-center gap-3 mb-3 sm:mb-4">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/10 backdrop-blur-sm rounded-lg sm:rounded-xl flex items-center justify-center border border-white/20">
                            <Ship className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
                        </div>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-bold text-white">LogisticAI</h1>
                </div>

                {/* Card */}
                <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-6 md:p-8">
                    {submitted ? (
                        // Success State
                        <div className="text-center">
                            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <CheckCircle className="w-8 h-8 text-green-600" />
                            </div>

                            <h2 className="text-2xl font-bold text-gray-900 mb-2">
                                Check Your Email
                            </h2>

                            <p className="text-gray-600 mb-6">
                                If an account exists for <span className="font-medium">{email}</span>,
                                we've sent a 6-digit OTP to reset your password.
                            </p>

                            <p className="text-sm text-gray-500 mb-6">
                                The OTP is valid for 10 minutes.
                            </p>

                            <button
                                onClick={handleContinue}
                                className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-3 rounded-xl transition-colors"
                            >
                                Enter OTP
                            </button>

                            <p className="text-center mt-4 text-sm text-gray-600">
                                Didn't receive the email?{' '}
                                <button
                                    onClick={() => setSubmitted(false)}
                                    className="text-primary hover:underline font-medium"
                                >
                                    Try again
                                </button>
                            </p>
                        </div>
                    ) : (
                        // Form State
                        <>
                            <div className="text-center mb-8">
                                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Mail className="w-8 h-8 text-primary" />
                                </div>

                                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                                    Forgot Password?
                                </h2>

                                <p className="text-gray-600">
                                    Enter your email and we'll send you an OTP to reset your password.
                                </p>
                            </div>

                            {error && (
                                <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-6 text-sm">
                                    {error}
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Email Address
                                    </label>
                                    <input
                                        type="email"
                                        placeholder="you@company.com"
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        autoComplete="email"
                                        autoFocus
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? 'Sending OTP...' : 'Send OTP'}
                                </button>
                            </form>

                            <p className="text-center mt-6 text-sm text-gray-600">
                                Remember your password?{' '}
                                <Link
                                    to="/login"
                                    className="text-primary hover:underline font-medium"
                                >
                                    Sign in
                                </Link>
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
