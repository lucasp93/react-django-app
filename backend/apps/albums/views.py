from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework import status, viewsets
from ..users.permissions import IsAdminRoleOrReadOnly
from ..albums.models import Album
from ..albums.serializers import AlbumFilterSerializer, AlbumSerializer

class AlbumViewSet(viewsets.ModelViewSet):
    """
    Album standard actions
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