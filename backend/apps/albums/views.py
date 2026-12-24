from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework.response import Response
from rest_framework import status, viewsets
from ..schema import ADMIN_ERRORS, NO_CONTENT, NOT_FOUND, OPTIONAL_TOKEN, invalid
from ..users.permissions import IsAdminRoleOrReadOnly
from ..albums.models import Album
from ..albums.serializers import AlbumFilterSerializer, AlbumSerializer

@extend_schema_view(
    list=extend_schema(
        summary="List albums",
        description="Returns every album, without its photos. Filter by `event` to get only weddings, birthdays or family sessions. No account is needed.",
        auth=OPTIONAL_TOKEN,
        parameters=[OpenApiParameter("event", description="An album type of the settings, such as `wedding`.")],
    ),
    retrieve=extend_schema(
        summary="Get an album",
        description="Returns the name, event, author and dates of one album. To get its photos, use `GET /api/photos/?album_id=<id>`. No account is needed.",
        auth=OPTIONAL_TOKEN, responses={200: AlbumSerializer, 404: NOT_FOUND}
    ),
    create=extend_schema(
        summary="Create an album (admin)",
        description="Adds an album for one of the album types of the settings, such as `wedding`. The name must not be used by another album. Photos are added afterwards with `POST /api/photos/`.",
        responses={201: AlbumSerializer, 400: invalid(), **ADMIN_ERRORS}
    ),
    update=extend_schema(
        summary="Replace an album (admin)",
        description="Updates an album with all its data: `name`, `event` and `author` are required. To send only what changes, use PATCH.",
        responses={200: AlbumSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    partial_update=extend_schema(
        summary="Change an album (admin)",
        description="Updates only the fields that are sent, for example just the `name`.",
        responses={200: AlbumSerializer, 400: invalid(), 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
    destroy=extend_schema(
        summary="Delete an album and its photos (admin)",
        description="Permanently deletes the album and every photo in it, which also removes them from the users' favorites. Orders already placed keep their copy of each photo's name, image and price.",
        responses={204: NO_CONTENT, 404: NOT_FOUND, **ADMIN_ERRORS},
    ),
)
class AlbumViewSet(viewsets.ModelViewSet):
    """
    Anyone can see the albums; only admins can create, change and delete them.
    """

    permission_classes = [IsAdminRoleOrReadOnly]

    queryset = Album.objects.all()
    serializer_class = AlbumSerializer

    def get_queryset(self):
        queryset = Album.objects.all().order_by('id')
        filters = AlbumFilterSerializer(data=self.request.query_params.dict())
        filters.is_valid(raise_exception=True)
        event = filters.validated_data.get('event')
        if event:
            queryset = queryset.filter(event=event)
        return queryset

    #@action(detail=False, methods=['get'])
    def list(self, request):
        albums = self.get_queryset()
        serializer = self.get_serializer(albums, many=True)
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