from django.db.models import Exists, OuterRef
from rest_framework.response import Response
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from ..users.permissions import IsAdminRoleOrReadOnly
from ..photos.models import Photo
from ..photos.serializers import PhotoFilterSerializer, PhotoSerializer

class PhotoViewSet(viewsets.ModelViewSet):
    """
    Photo standard actions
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

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def favorites(self, request):
        """
        Photos the current user marked as favorite
        """
        photos = self.get_queryset().filter(is_favorite=True)
        return Response(self.get_serializer(photos, many=True).data)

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