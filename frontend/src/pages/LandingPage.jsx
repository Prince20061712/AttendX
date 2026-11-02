import React from 'react';
import { Link } from 'react-router-dom';
import { ChassisLayout } from '../components/common/ChassisLayout';
import { StatDisplay } from '../components/common/StatDisplay';
import { 
  ShieldCheck, 
  QrCode, 
  Camera, 
  MapPin, 
  ArrowRight,
  UserCheck,
  CheckCircle2,
  Users,
  Lock,
  Layers,
  Sparkles
} from 'lucide-react';

export function LandingPage() {
  return (
    <ChassisLayout
      title="Smart Campus Verification"
      subtitle="Dual-phase attendance orchestration combining 10-second rotating QR challenges, 128-dimensional facial biometrics, and classroom GPS geofencing."
      heroMetrics={[
        {
          label: 'Verification Integrity',
          value: '99.98%',
          sublabel: 'Zero proxy tolerance across 4 depts',
          badge: 'Statutory Defense',
          icon: ShieldCheck
        },
        {
          label: 'Rotational QR TTL',
          value: '10s',
          sublabel: 'HMAC-SHA256 signed challenge token',
          badge: 'Anti-Screenshot Enforced',
          icon: QrCode
        },
        {
          label: 'Geofence Radius',
          value: '≤ 50m',
          sublabel: 'Classroom BLE & GPS beacon lock',
          badge: 'Campus Proximity Guard',
          icon: MapPin
        }
      ]}
      actions={
        <div className="flex items-center gap-3">
          <Link to="/login" className="btn-primary text-xs">
            <UserCheck className="w-4 h-4" />
            Sign In to Console
          </Link>
          <Link to="/register" className="btn-secondary text-xs">
            Register Account
          </Link>
        </div>
      }
    >
      <div className="space-y-8">
        {/* Supporting Facts Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatDisplay
            label="Biometric Vectors"
            value="128-d"
            unit="Euclidean"
            icon={Camera}
          />
          <StatDisplay
            label="QR Rotation TTL"
            value="10s"
            unit="Lazy Cipher"
            icon={QrCode}
          />
          <StatDisplay
            label="Classroom Geofence"
            value="≤ 50m"
            unit="Anchor Radius"
            icon={MapPin}
          />
          <StatDisplay
            label="Anti-Proxy Security"
            value="Level 4"
            unit="Triad Defense"
            icon={ShieldCheck}
          />
        </div>

        {/* Feature Matrix: 3 Triad Pillars */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-primary tracking-tight">
                Core Anti-Proxy Triad
              </h2>
              <p className="text-xs text-on-surface-variant">Triple-layer cryptographic & biometric attestation</p>
            </div>
            <span className="text-xs font-semibold text-secondary bg-secondary-container px-3 py-1 rounded-full">
              Hardware Bound
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Feature 1: Rotational QR in Periwinkle */}
            <div className="card-periwinkle p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-white/20 text-white flex items-center justify-center shadow-sm">
                  <QrCode className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-white">
                  Rotating QR Challenges
                </h3>
                <p className="text-sm text-white/90 leading-relaxed">
                  Cryptographically signed JSON Web Tokens rotate every 10 seconds with single-use nonce tracking. Prevents static screenshot forwarding and remote proxy marking.
                </p>
              </div>

              <div className="bg-white/15 px-4 py-3 rounded-2xl flex items-center justify-between text-xs font-semibold text-white">
                <span>ROTATION FREQUENCY</span>
                <span className="bg-white text-primary px-2.5 py-0.5 rounded-full font-bold">10 SECONDS</span>
              </div>
            </div>

            {/* Feature 2: Facial Biometrics */}
            <div className="card-white p-8 flex flex-col justify-between space-y-6 border border-surface-container-high/60">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-surface-container-low text-primary flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-primary">
                  128-d Biometrics
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  MobileFaceNet extracts 128-dimensional facial embeddings directly from user selfie frames, verifying Euclidean similarity against authorized enrollment templates.
                </p>
              </div>

              <div className="bg-surface-container-low px-4 py-3 rounded-2xl flex items-center justify-between text-xs font-semibold text-primary">
                <span>SIMILARITY THRESHOLD</span>
                <span className="text-secondary font-bold">DIST &lt; 0.60</span>
              </div>
            </div>

            {/* Feature 3: GPS Geofencing */}
            <div className="card-white p-8 flex flex-col justify-between space-y-6 border border-surface-container-high/60">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-surface-container-low text-primary flex items-center justify-center">
                  <MapPin className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-primary">
                  GPS Geofence Anchor
                </h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  Haversine spherical distance calculations enforce physical presence within a strict 50-metre radius of the lecturer's beacon.
                </p>
              </div>

              <div className="bg-surface-container-low px-4 py-3 rounded-2xl flex items-center justify-between text-xs font-semibold text-primary">
                <span>MAX DISPERSION</span>
                <span className="text-emerald-700 font-bold">50 METRES</span>
              </div>
            </div>
          </div>
        </section>

        {/* Role Portal Shelves */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-bold text-primary tracking-tight">
              Portal Access
            </h2>
            <span className="text-xs text-on-surface-variant font-medium">Choose your authorized station</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Student Shelf */}
            <div className="card-white p-6 flex flex-col justify-between border border-surface-container-high/60">
              <div>
                <span className="text-xs font-bold text-secondary uppercase tracking-wider">Station 01</span>
                <h4 className="text-lg font-bold text-primary mt-2">Student Portal</h4>
                <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">
                  Review personal course attendance quotas, view active broadcast alerts, submit leave excuse petitions, and scan classroom QR codes.
                </p>
              </div>
              <div className="pt-5 mt-4 border-t border-surface-container-high">
                <Link to="/student" className="btn-secondary w-full text-xs">
                  Open Student Portal <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Faculty Shelf */}
            <div className="card-white p-6 flex flex-col justify-between border border-surface-container-high/60">
              <div>
                <span className="text-xs font-bold text-secondary uppercase tracking-wider">Station 02</span>
                <h4 className="text-lg font-bold text-primary mt-2">Faculty Workspace</h4>
                <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">
                  Launch attendance sessions, broadcast dynamic QR codes to classroom smartboards, monitor real-time check-in feeds, and petition corrections.
                </p>
              </div>
              <div className="pt-5 mt-4 border-t border-surface-container-high">
                <Link to="/faculty" className="btn-primary w-full text-xs">
                  Open Faculty Console <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Admin Shelf */}
            <div className="card-white p-6 flex flex-col justify-between border border-surface-container-high/60">
              <div>
                <span className="text-xs font-bold text-secondary uppercase tracking-wider">Station 03</span>
                <h4 className="text-lg font-bold text-primary mt-2">Dean & Admin Command</h4>
                <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">
                  Review institutional telemetries, approve attendance corrections, excuse student leaves, and dispatch automated defaulter advisories.
                </p>
              </div>
              <div className="pt-5 mt-4 border-t border-surface-container-high">
                <Link to="/admin" className="btn-periwinkle w-full text-xs">
                  Open Dean Console <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </ChassisLayout>
  );
}
