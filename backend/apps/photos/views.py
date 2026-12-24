from django.db.models import Exists, OuterRef
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework.response import Response
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from ..schema import ADMIN_ERRORS, NO_CONTENT, NOT_FOUND, OPTIONAL_TOKEN, NOT_LOGGED_IN, invalid
from ..users.permissions import IsAdminRoleOrReadOnly
from ..photos.models import Photo
from ..photos.serializers import PhotoFilterSerializer, PhotoSerializer

@extend_schema_view(
    list=extend_schema(
        summary="List photos",
        description="Returns the photos of all albums. Filter by `album_id` to show one album, or by `featured` to get the highlighted ones. No account is needed; with a token, `is_favorite` tells which ones you marked.",
        auth=OPTIONAL_TOKEN,
        parameters=[PhotoFilterSerializer],
        responses={200: PhotoSerializer(many=True), 400: invalid("Invalid filter.")},
    ),
    retrieve=extend_schema(
        summary="Get a photo",
        description="Returns one photo with its image URL and album. No account is needed; with a token, `is_favorite` tells whether you marked it.",
        auth=OPTIONAL_TOKEN, responses={200: PhotoSerializer, 404: NOT_FOUND}
    ),
    create=extend_schema(
        summary="Create a photo (admin)",
        description="Adds a photo to an album. The image is not uploaded: send the `url` where it is hosted. The name must not be used by another photo. The first photo of an album becomes its cover; `cover: true` makes this one the cover instead.",
        responses={201: PhotoSerializer, 400: invalid(), **ADMIN_ERRORS}
    ),
    update=extend_schema(
        summary="Replace a photo (admin)",
        description="Updates a photo with all its data: `name`, `author`, `url` and `album` are required. To send only what changes, use PATCH. The current cover of an album cannot be unset: set `cover` on another photo.",
        responses={200: PhotoSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    partial_update=extend_schema(
        summary="Change a photo (admin)",
        description="Updates only the fields that are sent, for example `featured` to add it to the home page carousel, `cover` to make it the picture of its album, or `album` to move it.",
        responses={200: PhotoSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    destroy=extend_schema(
        summary="Delete a photo (admin)",
        description="Permanently deletes the photo and removes it from the users' favorites. If it was the cover, the oldest photo left in the album takes its place. Orders already placed keep their copy of its name, image and price.",
        responses={204: NO_CONTENT, 404: NOT_FOUND, **ADMIN_ERRORS}
    ),
)
class PhotoViewSet(viewsets.ModelViewSet):
    """
    Anyone can see the photos, and users can mark favorites; only admins can create, change and delete them.
    """

    permission_classes = [IsAdminRoleOrReadOnly]

    queryset = Photo.objects.all()
    serializer_class = PhotoSerializer

    def get_queryset(self):
        # user_id is None for anonymous visitors, which matches no favorite.
        favorites = Photo.favorited_by.through.objects.filter(
            photo_id=OuterRef('pk'), user_id=self.request.user.pk
        )
        queryset = Photo.objects.annotate(is_favorite=Exists(favorites)).order_by('id')
        # A plain dict without empty values: in a QueryDict, a missing boolean reads as False.
        params = {key: value for key, value in self.request.query_params.dict().items() if value}
        filters = PhotoFilterSerializer(data=params)
        filters.is_valid(raise_exception=True)
        album_id = filters.validated_data.get('album_id')
        featured = filters.validated_data.get('featured')
        if album_id is not None:
            queryset = queryset.filter(album_id=album_id)
        if featured is not None:
            queryset = queryset.filter(featured=featured)
        return queryset

    @extend_schema(
        summary="List my favorite photos",
        description="Returns only the photos that the logged-in user marked as favorite. Accepts the same filters as the list of photos.",
        parameters=[PhotoFilterSerializer],
        responses={200: PhotoSerializer(many=True), 400: invalid("Invalid filter."), 401: NOT_LOGGED_IN},
    )
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def favorites(self, request):
        """
        Photos the current user marked as favorite
        """
        photos = self.get_queryset().filter(is_favorite=True)
        return Response(self.get_serializer(photos, many=True).data)

    @extend_schema(
        methods=["PUT"],
        summary="Add a photo to my favorites",
        description="Marks the photo as a favorite of the logged-in user. Repeating it changes nothing. No body is needed.",
        request=None,
        responses={204: NO_CONTENT, 401: NOT_LOGGED_IN, 404: NOT_FOUND},
    )
    @extend_schema(
        methods=["DELETE"],
        summary="Remove a photo from my favorites",
        description="Unmarks the photo for the logged-in user. The photo itself is not deleted.",
        request=None,
        responses={204: NO_CONTENT, 401: NOT_LOGGED_IN, 404: NOT_FOUND},
    )
    @action(detail=True, methods=['put', 'delete'], permission_classes=[IsAuthenticated])
    def favorite(self, request, pk=None):
        """
        Mark (PUT) or unmark (DELETE) a photo as favorite for the current user
        """
        photo = self.get_object()
        if request.method == 'PUT':
            photo.favorited_by.add(request.user)
        else:
            photo.favorited_by.remove(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)

    #@action(detail=False, methods=['get'])
    def list(self, request):
        photos = self.get_queryset()
        serializer = self.get_serializer(photos, many=True)
        return Response(serializer.data)
    
    #@action(detail=True, methods=['get'])
    def retrieve(self, request, pk):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    #@action(detail=False, methods=['post'])
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Perform save logic
        serializer.save()
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    #@action(detail=True, methods=['put'])
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
    
    #@action(detail=True, methods=['patch'])
    def partial_update(self, request, *args, **kwargs):
        kwargs['partial'] = True
        return self.update(request, *args, **kwargs)
    
    #@action(detail=True, methods=['delete'])
    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)