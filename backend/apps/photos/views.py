from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework import status, viewsets
from ..photos.models import Photo
from ..photos.serializers import PhotoSerializer

class PhotoViewSet(viewsets.ModelViewSet):
    """
    Photo standard actions
    """

    queryset = Photo.objects.all()
    serializer_class = PhotoSerializer

    def get_queryset(self):
        queryset = Photo.objects.all().order_by('id')
        album_id = self.request.query_params.get('album_id')
        featured = self.request.query_params.get('featured')
        if album_id:
            queryset = queryset.filter(album_id=album_id)
        if featured:
            queryset = queryset.filter(featured=featured)
        return queryset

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