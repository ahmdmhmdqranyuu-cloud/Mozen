#!/usr/bin/env python3
"""
Safely provisions a Google Play Upload Keystore (.jks / PKCS12) locally using Java keytool,
writes the git-ignored android/keystore.properties file for Gradle (`./gradlew bundleRelease`),
and prepares Base64 + PEM exports without committing any keys or passwords to Git.
"""

import argparse
import base64
import os
import pathlib
import secrets
import shutil
import string
import subprocess
import sys


def generate_strong_password(length: int = 24) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%^*_-+="
    required = [
        secrets.choice(string.ascii_uppercase),
        secrets.choice(string.ascii_lowercase),
        secrets.choice(string.digits),
        secrets.choice("!@#$%^*_-+="),
    ]
    rest = [secrets.choice(alphabet) for _ in range(max(length - len(required), 12))]
    chars = required + rest
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)


def chmod_owner_only(path: pathlib.Path) -> None:
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate a Google Play Upload Keystore and git-ignored android/keystore.properties."
    )
    parser.add_argument(
        "--keystore-out",
        default="android/keystores/rafiq-upload-key.jks",
        help="Destination path for the new PKCS12 Upload Keystore (must remain git-ignored)",
    )
    parser.add_argument(
        "--props-out",
        default="android/keystore.properties",
        help="Destination path for git-ignored Gradle keystore.properties",
    )
    parser.add_argument(
        "--alias",
        default="rafiq_upload",
        help="Upload key alias inside the keystore",
    )
    parser.add_argument(
        "--dname",
        default="CN=Rafiq Al-Muslim, OU=Mobile, O=Mozen, C=EG",
        help="X.509 Distinguished Name for the Upload Key certificate",
    )
    parser.add_argument(
        "--validity-days",
        type=int,
        default=10000,
        help="Certificate validity period in days (default: 10000)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing keystore/properties if present (DANGEROUS for published apps)",
    )
    parser.add_argument(
        "--print-secrets",
        action="store_true",
        help="Print GitHub Secrets values to stdout (use ONLY in a private terminal/shell)",
    )
    args = parser.parse_args()

    keytool = shutil.which("keytool")
    if not keytool:
        print(
            "ERROR: Java 'keytool' was not found on PATH. Install JDK 17+ (e.g. Temurin JDK 17) first.",
            file=sys.stderr,
        )
        return 1

    ks_path = pathlib.Path(args.keystore_out).resolve()
    props_path = pathlib.Path(args.props_out).resolve()
    android_root = pathlib.Path("android").resolve()

    if ks_path.exists() and not args.force:
        print(
            f"ERROR: Refusing to overwrite existing keystore at {ks_path}. "
            "Back it up before using --force, or reuse the existing Upload Key.",
            file=sys.stderr,
        )
        return 1

    ks_path.parent.mkdir(parents=True, exist_ok=True)
    props_path.parent.mkdir(parents=True, exist_ok=True)

    password = generate_strong_password()

    cmd = [
        keytool,
        "-genkeypair",
        "-v",
        "-storetype",
        "PKCS12",
        "-keystore",
        str(ks_path),
        "-alias",
        args.alias,
        "-keyalg",
        "RSA",
        "-keysize",
        "2048",
        "-validity",
        str(args.validity_days),
        "-storepass",
        password,
        "-keypass",
        password,
        "-dname",
        args.dname,
    ]
    proc = subprocess.run(cmd, text=True, capture_output=True)
    if proc.returncode != 0:
        print(proc.stdout, file=sys.stderr)
        print(proc.stderr, file=sys.stderr)
        return proc.returncode

    chmod_owner_only(ks_path)

    # Verify keystore integrity immediately with keytool -list
    subprocess.run(
        [
            keytool,
            "-list",
            "-v",
            "-keystore",
            str(ks_path),
            "-alias",
            args.alias,
            "-storepass",
            password,
        ],
        check=True,
        text=True,
        capture_output=True,
    )

    # Export public PEM certificate for Google Play App Signing enrollment
    cert_path = ks_path.parent / "upload_certificate.pem"
    subprocess.run(
        [
            keytool,
            "-export",
            "-rfc",
            "-keystore",
            str(ks_path),
            "-alias",
            args.alias,
            "-storepass",
            password,
            "-file",
            str(cert_path),
        ],
        check=True,
        text=True,
        capture_output=True,
    )

    try:
        rel_ks = os.path.relpath(ks_path, start=android_root).replace("\\", "/")
    except ValueError:
        rel_ks = str(ks_path).replace("\\", "/")

    props_content = (
        "# Local Upload Key configuration (git-ignored — NEVER commit this file)\n"
        f"storeFile={rel_ks}\n"
        f"storePassword={password}\n"
        f"keyAlias={args.alias}\n"
        f"keyPassword={password}\n"
    )
    props_path.write_text(props_content, encoding="utf-8")
    chmod_owner_only(props_path)

    b64_path = ks_path.parent / f"{ks_path.stem}.keystore.b64"
    b64_payload = base64.b64encode(ks_path.read_bytes()).decode("ascii")
    b64_path.write_text(b64_payload, encoding="utf-8")
    chmod_owner_only(b64_path)

    print("Upload Keystore created and verified with keytool successfully!")
    print(f"- Keystore (.jks)     : {ks_path}")
    print(f"- Gradle config       : {props_path}")
    print(f"- GitHub Base64 file  : {b64_path}")
    print(f"- Play Public Cert    : {cert_path}")
    print(f"- Key Alias           : {args.alias}")
    print("- Passwords           : saved inside git-ignored android/keystore.properties (store in your password manager + cloud backup).")
    if args.print_secrets:
        print("\n=== COPY INTO GITHUB REPOSITORY SECRETS (KEEP PRIVATE) ===")
        print(f"ANDROID_KEY_ALIAS={args.alias}")
        print(f"ANDROID_KEYSTORE_PASSWORD={password}")
        print(f"ANDROID_KEY_PASSWORD={password}")
        print(f"ANDROID_KEYSTORE_BASE64={b64_payload}")
        print("==========================================================")
    print("\nNext steps:")
    print("1) Back up the .jks file and password safely outside Git (e.g., encrypted Drive / Password Manager).")
    print("2) Local signed AAB build : cd android && ./gradlew :app:bundleRelease")
    print("3) GitHub Actions CI      : Add ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, and ANDROID_KEY_PASSWORD to Repository Secrets.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
