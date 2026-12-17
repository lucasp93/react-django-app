import i18n from '../i18n';

/** Whether a photo's url is a web address, rather than the path of a file uploaded to the storage. */
export const isWebUrl = (value: string) => /^https?:\/\//i.test(value);

/**
 * Uploads a photo chosen from the device and returns its path in the storage, which is saved as the photo's url.
 *
 * NOT AVAILABLE YET: once the app is deployed (GCP, AWS or Azure), send the file to the backend here,
 * for example as multipart form data, and return the path it answers with.
 */
export async function uploadImage(file: File): Promise<string> {
    // ─────────────────────────────────────────────────────────────────────────────────────────────
    // REFERENCE: upload to Google Cloud Storage (GCP) or Amazon S3 (AWS) with a signed URL.
    //
    // How it works, the same for both:
    //   1. The frontend asks the backend for a signed upload URL. Only admins may ask.
    //   2. The backend chooses the path in the bucket and signs a URL that allows one PUT of that
    //      file, for a few minutes. The cloud credentials never reach the browser.
    //   3. The browser sends the file straight to the bucket, so large photos don't go through Django.
    //   4. This function returns the path, which the form saves as the photo's url.
    //
    // ── 1. Frontend: this function (identical for GCP and AWS) ───────────────────────────────────
    //
    //   Imports at the top of this file:
    //     import { apiFetch, errorMessage } from '../auth/api';
    //
    //   const response = await apiFetch('/api/photos/upload-url/', {
    //       method: 'POST',
    //       headers: { 'Content-Type': 'application/json' },
    //       body: JSON.stringify({ name: file.name, content_type: file.type, size: file.size }),
    //   });
    //   const data = await response.json().catch(() => null);
    //   if (!response.ok) throw new Error(errorMessage(data));
    //
    //   // The Content-Type must be the one the URL was signed with, or the bucket rejects the file.
    //   const upload = await fetch(data.upload_url, {
    //       method: 'PUT',
    //       headers: { 'Content-Type': file.type },
    //       body: file,
    //   }).catch(() => null);
    //   if (!upload?.ok) throw new Error(i18n.t('common.serverError'));
    //
    //   return data.path; // Such as photos/3f2a…9c.jpg
    //
    //   Then delete `void file;` and the `throw` below.
    //
    // ── 2. Backend: shared by both (Django) ──────────────────────────────────────────────────────
    //
    //   backend/apps/photos/models.py: a storage path is not a web address, so URLField rejects it.
    //     url = models.CharField(max_length=500)
    //   Then: python manage.py makemigrations photos && python manage.py migrate
    //
    //   backend/core/settings.py:
    //     STORAGE_PROVIDER = os.getenv("STORAGE_PROVIDER", "")        # "gcp" or "aws"
    //     STORAGE_BUCKET = os.getenv("STORAGE_BUCKET", "")            # Bucket name, without gs:// or s3://
    //     STORAGE_UPLOAD_PREFIX = "photos/"
    //     STORAGE_MAX_UPLOAD_BYTES = 15 * 1024 * 1024                 # 15 MB
    //     STORAGE_URL_EXPIRATION_SECONDS = 15 * 60                    # How long the signed URL works
    //
    //   backend/apps/photos/views.py, a new action in PhotoViewSet:
    //     import mimetypes, uuid
    //     from django.conf import settings
    //     from ..users.permissions import IsAdminRole
    //     from .storage import signed_upload_url
    //
    //     @action(detail=False, methods=['post'], url_path='upload-url', permission_classes=[IsAdminRole])
    //     def upload_url(self, request):
    //         """
    //         A signed URL to upload one photo straight to the bucket, and the path it will have
    //         """
    //         content_type = str(request.data.get('content_type', ''))
    //         size = int(request.data.get('size') or 0)
    //         if not content_type.startswith('image/'):
    //             return Response({'detail': 'Only image files can be uploaded.'}, status=status.HTTP_400_BAD_REQUEST)
    //         if not 0 < size <= settings.STORAGE_MAX_UPLOAD_BYTES:
    //             return Response({'detail': 'The photo is too large.'}, status=status.HTTP_400_BAD_REQUEST)
    //         # A random name: never trust the name of the client's file, and never overwrite another.
    //         extension = mimetypes.guess_extension(content_type) or ''
    //         path = f'{settings.STORAGE_UPLOAD_PREFIX}{uuid.uuid4().hex}{extension}'
    //         return Response({'upload_url': signed_upload_url(path, content_type), 'path': path})
    //
    //   The router already serves it at POST /api/photos/upload-url/.
    //
    //   To show the photos, <img> needs a full address, not the path. Add a read-only field to
    //   PhotoSerializer and use it in the galleries, keeping `url` as the path for the form:
    //     image_url = serializers.SerializerMethodField()
    //     def get_image_url(self, photo):
    //         return photo.url if photo.url.startswith(('http://', 'https://')) else public_url(photo.url)
    //
    //   backend/apps/photos/storage.py: the version of the chosen cloud, below.
    //
    // ── 3a. GCP: Google Cloud Storage ─────────────────────────────────────────────────────────────
    //
    //   Package:   uv add google-cloud-storage      (or add it to requirements.txt)
    //
    //   backend/.env:
    //     STORAGE_PROVIDER=gcp
    //     STORAGE_BUCKET=my-photos-bucket
    //     # Only outside Google Cloud, such as locally: a service account key file.
    //     # On Cloud Run, App Engine or GKE, leave it out and the service's account is used.
    //     GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
    //
    //   backend/apps/photos/storage.py:
    //     from datetime import timedelta
    //     import google.auth
    //     from google.auth.transport.requests import Request
    //     from google.cloud import storage
    //     from django.conf import settings
    //
    //     def signed_upload_url(path, content_type):
    //         credentials, project = google.auth.default()
    //         # On Cloud Run there is no private key to sign with: refreshing gives a token,
    //         # and Google signs through the IAM API (role Service Account Token Creator, below).
    //         credentials.refresh(Request())
    //         blob = storage.Client(project=project, credentials=credentials).bucket(settings.STORAGE_BUCKET).blob(path)
    //         return blob.generate_signed_url(
    //             version='v4',
    //             method='PUT',
    //             content_type=content_type,
    //             expiration=timedelta(seconds=settings.STORAGE_URL_EXPIRATION_SECONDS),
    //             service_account_email=credentials.service_account_email,
    //             access_token=credentials.token,
    //         )
    //
    //     def public_url(path):
    //         return f'https://storage.googleapis.com/{settings.STORAGE_BUCKET}/{path}'
    //
    //   Cloud setup (gcloud CLI), with SA = the email of the backend's service account:
    //     gcloud storage buckets create gs://my-photos-bucket --location=europe-west1 --uniform-bucket-level-access
    //     # The backend may create files in the bucket:
    //     gcloud storage buckets add-iam-policy-binding gs://my-photos-bucket \
    //         --member=serviceAccount:SA --role=roles/storage.objectCreator
    //     # The backend may sign URLs with its own account (needed on Cloud Run, without a key file):
    //     gcloud iam service-accounts add-iam-policy-binding SA \
    //         --member=serviceAccount:SA --role=roles/iam.serviceAccountTokenCreator
    //     # Anyone may see the photos, as with the current URLs:
    //     gcloud storage buckets add-iam-policy-binding gs://my-photos-bucket \
    //         --member=allUsers --role=roles/storage.objectViewer
    //     # The browser may send files from the site (CORS):
    //     gcloud storage buckets update gs://my-photos-bucket --cors-file=cors.json
    //
    //   cors.json:
    //     [{
    //       "origin": ["https://your-frontend-domain.com", "http://localhost:5173"],
    //       "method": ["PUT"],
    //       "responseHeader": ["Content-Type"],
    //       "maxAgeSeconds": 3600
    //     }]
    //
    // ── 3b. AWS: Amazon S3 ────────────────────────────────────────────────────────────────────────
    //
    //   Package:   uv add boto3      (or add it to requirements.txt)
    //
    //   backend/.env:
    //     STORAGE_PROVIDER=aws
    //     STORAGE_BUCKET=my-photos-bucket
    //     AWS_S3_REGION_NAME=eu-west-1
    //     # Only outside AWS, such as locally: the keys of an IAM user.
    //     # On ECS, EC2, App Runner or Lambda, leave them out and give the service an IAM role instead.
    //     AWS_ACCESS_KEY_ID=...
    //     AWS_SECRET_ACCESS_KEY=...
    //
    //   backend/core/settings.py, besides the shared settings:
    //     AWS_S3_REGION_NAME = os.getenv("AWS_S3_REGION_NAME", "")
    //
    //   backend/apps/photos/storage.py:
    //     import boto3
    //     from botocore.config import Config
    //     from django.conf import settings
    //
    //     def signed_upload_url(path, content_type):
    //         # boto3 finds the credentials by itself: the variables above, or the service's role.
    //         s3 = boto3.client('s3', region_name=settings.AWS_S3_REGION_NAME, config=Config(signature_version='s3v4'))
    //         return s3.generate_presigned_url(
    //             'put_object',
    //             Params={'Bucket': settings.STORAGE_BUCKET, 'Key': path, 'ContentType': content_type},
    //             ExpiresIn=settings.STORAGE_URL_EXPIRATION_SECONDS,
    //         )
    //
    //     def public_url(path):
    //         return f'https://{settings.STORAGE_BUCKET}.s3.{settings.AWS_S3_REGION_NAME}.amazonaws.com/{path}'
    //         # Or the address of a CloudFront distribution in front of the bucket, which is faster.
    //
    //   Cloud setup (AWS CLI):
    //     aws s3api create-bucket --bucket my-photos-bucket --region eu-west-1 \
    //         --create-bucket-configuration LocationConstraint=eu-west-1
    //     # Anyone may see the photos: allow a public bucket policy, then add it.
    //     aws s3api put-public-access-block --bucket my-photos-bucket --public-access-block-configuration \
    //         BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=false,RestrictPublicBuckets=false
    //     aws s3api put-bucket-policy --bucket my-photos-bucket --policy file://bucket-policy.json
    //     # The browser may send files from the site (CORS):
    //     aws s3api put-bucket-cors --bucket my-photos-bucket --cors-configuration file://cors.json
    //
    //   bucket-policy.json (public reading of the photos only):
    //     {
    //       "Version": "2012-10-17",
    //       "Statement": [{
    //         "Effect": "Allow",
    //         "Principal": "*",
    //         "Action": "s3:GetObject",
    //         "Resource": "arn:aws:s3:::my-photos-bucket/photos/*"
    //       }]
    //     }
    //
    //   IAM policy of the backend's user or role (it may only create photos):
    //     {
    //       "Version": "2012-10-17",
    //       "Statement": [{
    //         "Effect": "Allow",
    //         "Action": "s3:PutObject",
    //         "Resource": "arn:aws:s3:::my-photos-bucket/photos/*"
    //       }]
    //     }
    //
    //   cors.json:
    //     {
    //       "CORSRules": [{
    //         "AllowedOrigins": ["https://your-frontend-domain.com", "http://localhost:5173"],
    //         "AllowedMethods": ["PUT"],
    //         "AllowedHeaders": ["Content-Type"],
    //         "MaxAgeSeconds": 3600
    //       }]
    //     }
    //
    // ── Both: also consider ──────────────────────────────────────────────────────────────────────
    //   - Deleting a photo leaves its file in the bucket. Delete it from PhotoViewSet.perform_destroy
    //     (blob.delete() in GCP, s3.delete_object(...) in AWS), which needs delete permission too
    //     (roles/storage.objectAdmin, or s3:DeleteObject).
    //   - Content Security Policy, if the site sets one: allow the bucket's domain in img-src and connect-src.
    // ─────────────────────────────────────────────────────────────────────────────────────────────
    void file;
    throw new Error(i18n.t('imageField.uploadUnavailable'));
}
