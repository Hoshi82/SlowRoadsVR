#include <d3d11_1.h>
struct GpuPair{
 ComPtr<ID3D11Texture2D> eyes[2];
 ComPtr<ID3D11Device1> device;
 HANDLE parent=nullptr;
 ~GpuPair(){if(parent)CloseHandle(parent);}
 bool copy(ID3D11Device* dev,ID3D11DeviceContext* ctx,UINT w,UINT h,DWORD pid,HANDLE remote){
  if(!parent)parent=OpenProcess(PROCESS_DUP_HANDLE,FALSE,pid);
  if(!parent)return false;
  HANDLE local=nullptr;
  if(!DuplicateHandle(parent,remote,GetCurrentProcess(),&local,0,FALSE,DUPLICATE_SAME_ACCESS))return false;
  ComPtr<ID3D11Texture2D> src;
  if(!device)dev->QueryInterface(IID_PPV_ARGS(&device));
  HRESULT result=device?device->OpenSharedResource1(local,IID_PPV_ARGS(&src)):E_FAIL;
  CloseHandle(local);
  if(FAILED(result)){fprintf(stderr,"OpenSharedResource1 %08lx\n",result);return false;}
  D3D11_TEXTURE2D_DESC desc{};
  src->GetDesc(&desc);
  if(desc.Width!=2*w||desc.Height!=h||(desc.Format!=DXGI_FORMAT_B8G8R8A8_UNORM&&desc.Format!=DXGI_FORMAT_R8G8B8A8_UNORM)){
   fprintf(stderr,"GPU texture %u %u %u\n",desc.Width,desc.Height,desc.Format);return false;
  }
  if(!eyes[0]){
   desc.Width=w;desc.MiscFlags=0;desc.BindFlags=D3D11_BIND_SHADER_RESOURCE|D3D11_BIND_RENDER_TARGET;
   for(auto& eye:eyes)if(FAILED(dev->CreateTexture2D(&desc,nullptr,&eye)))return false;
  }
  ComPtr<IDXGIKeyedMutex> mutex;
  if(SUCCEEDED(src.As(&mutex))&&mutex->AcquireSync(0,30)!=S_OK)return false;
  for(UINT i=0;i<2;i++){
   D3D11_BOX box{i*w,0,0,(i+1)*w,h,1};
   ctx->CopySubresourceRegion(eyes[i].Get(),0,0,0,0,src.Get(),0,&box);
  }
  ctx->Flush();
  if(mutex)mutex->ReleaseSync(0);
  return true;
 }
};
