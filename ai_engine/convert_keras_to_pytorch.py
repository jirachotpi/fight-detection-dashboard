import os
import sys
import numpy as np

if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
import tensorflow as tf
try:
    tf.config.set_visible_devices([], 'GPU')
except Exception:
    pass
import torch
import torch.nn as nn

class ExactBiGRU(nn.Module):
    def __init__(self, input_dim=9, hidden_dim=64):
        super().__init__()
        self.gru1_fwd = nn.GRUCell(input_dim, hidden_dim)
        self.gru1_bwd = nn.GRUCell(input_dim, hidden_dim)
        self.bn1 = nn.BatchNorm1d(hidden_dim * 2, eps=1e-3)
        
        self.gru2_fwd = nn.GRUCell(hidden_dim * 2, hidden_dim)
        self.gru2_bwd = nn.GRUCell(hidden_dim * 2, hidden_dim)
        self.bn2 = nn.BatchNorm1d(hidden_dim * 2, eps=1e-3)
        
        self.fc1 = nn.Linear(hidden_dim * 2, 32)
        self.relu = nn.ReLU()
        self.fc2 = nn.Linear(32, 1)
        self.sigmoid = nn.Sigmoid()

    def forward(self, x):
        B, T, D = x.shape
        h_fwd = torch.zeros(B, 64, device=x.device)
        h_bwd = torch.zeros(B, 64, device=x.device)
        out_fwd, out_bwd = [], []
        for t in range(T):
            h_fwd = self.gru1_fwd(x[:, t, :], h_fwd)
            out_fwd.append(h_fwd)
            h_bwd = self.gru1_bwd(x[:, T - 1 - t, :], h_bwd)
            out_bwd.append(h_bwd)
        out_bwd.reverse()
        
        out_seq1 = torch.cat([torch.stack(out_fwd, dim=1), torch.stack(out_bwd, dim=1)], dim=-1)
        out_seq1_bn = self.bn1(out_seq1.transpose(1, 2)).transpose(1, 2)
        
        h_fwd2 = torch.zeros(B, 64, device=x.device)
        h_bwd2 = torch.zeros(B, 64, device=x.device)
        for t in range(T):
            h_fwd2 = self.gru2_fwd(out_seq1_bn[:, t, :], h_fwd2)
            h_bwd2 = self.gru2_bwd(out_seq1_bn[:, T - 1 - t, :], h_bwd2)
            
        out_last2 = torch.cat([h_fwd2, h_bwd2], dim=-1)
        out_last2_bn = self.bn2(out_last2)
        
        x_dense = self.relu(self.fc1(out_last2_bn))
        prob = self.sigmoid(self.fc2(x_dense))
        return prob

def convert_keras_gru_cell_weights(k_kernel, k_rec_kernel, k_bias):
    # Keras gates: [z, r, h] (each of size 64)
    # PyTorch gates: [r, z, n] (each of size 64)
    # weight_ih: shape (192, input_dim)
    w_z = k_kernel[:, 0:64].T
    w_r = k_kernel[:, 64:128].T
    w_h = k_kernel[:, 128:192].T
    weight_ih = np.concatenate([w_r, w_z, w_h], axis=0)
    
    # weight_hh: shape (192, 64)
    u_z = k_rec_kernel[:, 0:64].T
    u_r = k_rec_kernel[:, 64:128].T
    u_h = k_rec_kernel[:, 128:192].T
    weight_hh = np.concatenate([u_r, u_z, u_h], axis=0)
    
    # bias_ih: shape (192,) from k_bias[0]
    b_z_in = k_bias[0, 0:64]
    b_r_in = k_bias[0, 64:128]
    b_h_in = k_bias[0, 128:192]
    bias_ih = np.concatenate([b_r_in, b_z_in, b_h_in], axis=0)
    
    # bias_hh: shape (192,) from k_bias[1]
    b_z_rec = k_bias[1, 0:64]
    b_r_rec = k_bias[1, 64:128]
    b_h_rec = k_bias[1, 128:192]
    bias_hh = np.concatenate([b_r_rec, b_z_rec, b_h_rec], axis=0)
    
    return weight_ih, weight_hh, bias_ih, bias_hh

def convert_keras_to_pytorch(keras_path, output_pt_path):
    print(f"\n[CONVERT] Converting {os.path.basename(keras_path)} -> {os.path.basename(output_pt_path)}...")
    km = tf.keras.models.load_model(keras_path, compile=False)
    pt_model = ExactBiGRU(input_dim=9, hidden_dim=64)
    
    # Layer 0: BiGRU 1
    l0_w = km.layers[0].get_weights()
    # l0_w: [fwd_kernel, fwd_rec, fwd_bias, bwd_kernel, bwd_rec, bwd_bias]
    w_ih_fwd1, w_hh_fwd1, b_ih_fwd1, b_hh_fwd1 = convert_keras_gru_cell_weights(l0_w[0], l0_w[1], l0_w[2])
    w_ih_bwd1, w_hh_bwd1, b_ih_bwd1, b_hh_bwd1 = convert_keras_gru_cell_weights(l0_w[3], l0_w[4], l0_w[5])
    
    pt_model.gru1_fwd.weight_ih.data = torch.from_numpy(w_ih_fwd1).float()
    pt_model.gru1_fwd.weight_hh.data = torch.from_numpy(w_hh_fwd1).float()
    pt_model.gru1_fwd.bias_ih.data   = torch.from_numpy(b_ih_fwd1).float()
    pt_model.gru1_fwd.bias_hh.data   = torch.from_numpy(b_hh_fwd1).float()
    
    pt_model.gru1_bwd.weight_ih.data = torch.from_numpy(w_ih_bwd1).float()
    pt_model.gru1_bwd.weight_hh.data = torch.from_numpy(w_hh_bwd1).float()
    pt_model.gru1_bwd.bias_ih.data   = torch.from_numpy(b_ih_bwd1).float()
    pt_model.gru1_bwd.bias_hh.data   = torch.from_numpy(b_hh_bwd1).float()
    
    # Layer 1: BatchNorm 1
    l1_w = km.layers[1].get_weights()
    pt_model.bn1.weight.data        = torch.from_numpy(l1_w[0]).float()
    pt_model.bn1.bias.data          = torch.from_numpy(l1_w[1]).float()
    pt_model.bn1.running_mean.data  = torch.from_numpy(l1_w[2]).float()
    pt_model.bn1.running_var.data   = torch.from_numpy(l1_w[3]).float()
    
    # Layer 3: BiGRU 2
    l3_w = km.layers[3].get_weights()
    w_ih_fwd2, w_hh_fwd2, b_ih_fwd2, b_hh_fwd2 = convert_keras_gru_cell_weights(l3_w[0], l3_w[1], l3_w[2])
    w_ih_bwd2, w_hh_bwd2, b_ih_bwd2, b_hh_bwd2 = convert_keras_gru_cell_weights(l3_w[3], l3_w[4], l3_w[5])
    
    pt_model.gru2_fwd.weight_ih.data = torch.from_numpy(w_ih_fwd2).float()
    pt_model.gru2_fwd.weight_hh.data = torch.from_numpy(w_hh_fwd2).float()
    pt_model.gru2_fwd.bias_ih.data   = torch.from_numpy(b_ih_fwd2).float()
    pt_model.gru2_fwd.bias_hh.data   = torch.from_numpy(b_hh_fwd2).float()
    
    pt_model.gru2_bwd.weight_ih.data = torch.from_numpy(w_ih_bwd2).float()
    pt_model.gru2_bwd.weight_hh.data = torch.from_numpy(w_hh_bwd2).float()
    pt_model.gru2_bwd.bias_ih.data   = torch.from_numpy(b_ih_bwd2).float()
    pt_model.gru2_bwd.bias_hh.data   = torch.from_numpy(b_hh_bwd2).float()
    
    # Layer 4: BatchNorm 2
    l4_w = km.layers[4].get_weights()
    pt_model.bn2.weight.data        = torch.from_numpy(l4_w[0]).float()
    pt_model.bn2.bias.data          = torch.from_numpy(l4_w[1]).float()
    pt_model.bn2.running_mean.data  = torch.from_numpy(l4_w[2]).float()
    pt_model.bn2.running_var.data   = torch.from_numpy(l4_w[3]).float()
    
    # Layer 6: Dense 32
    l6_w = km.layers[6].get_weights()
    pt_model.fc1.weight.data = torch.from_numpy(l6_w[0].T).float()
    pt_model.fc1.bias.data   = torch.from_numpy(l6_w[1]).float()
    
    # Layer 7: Dense 1
    l7_w = km.layers[7].get_weights()
    pt_model.fc2.weight.data = torch.from_numpy(l7_w[0].T).float()
    pt_model.fc2.bias.data   = torch.from_numpy(l7_w[1]).float()
    
    pt_model.eval()
    
    # Test numerical equivalence on random dummy data
    dummy_x = np.random.randn(5, 64, 9).astype(np.float32)
    k_pred = km.predict(dummy_x, verbose=0).flatten()
    
    with torch.no_grad():
        pt_pred = pt_model(torch.from_numpy(dummy_x)).numpy().flatten()
        
    diff = np.max(np.abs(k_pred - pt_pred))
    print(f"   Keras Pred : {k_pred[:3]}")
    print(f"   PyTorch Pred: {pt_pred[:3]}")
    print(f"   Max absolute difference: {diff:.8f}")
    if diff < 1e-4:
        print("   [EQUIV] Perfect Numerical Equivalence Verified!")
    else:
        print(f"   [NOTICE] Difference is {diff}")
        
    os.makedirs(os.path.dirname(output_pt_path), exist_ok=True)
    torch.save(pt_model.state_dict(), output_pt_path)
    print(f"   [SAVE] Saved PyTorch model to: {output_pt_path} ({os.path.getsize(output_pt_path)/1024:.1f} KB)")
    return pt_model

def main():
    base_dir = r"D:\fight_detection_dashboard"
    ai_models_dir = os.path.join(base_dir, "ai_engine", "models")
    backend_models_dir = os.path.join(base_dir, "backend", "models")
    
    # 1. Convert Model 1: best_leatest (BiGRU v2.0 Flagship)
    v2_keras = os.path.join(ai_models_dir, "fight_detection_final_BiGRU_leatest.keras")
    v2_pt = os.path.join(ai_models_dir, "fight_detection_final_BiGRU_leatest_gpu.pt")
    convert_keras_to_pytorch(v2_keras, v2_pt)
    
    # Copy to backend/models as well
    import shutil
    shutil.copy(v2_pt, os.path.join(backend_models_dir, "fight_detection_final_BiGRU_leatest_gpu.pt"))
    # Also overwrite the default fight_detection_final_BiGRU_gpu.pt with the flagship v2.0 weights!
    shutil.copy(v2_pt, os.path.join(ai_models_dir, "fight_detection_final_BiGRU_gpu.pt"))
    shutil.copy(v2_pt, os.path.join(backend_models_dir, "fight_detection_final_BiGRU_gpu.pt"))
    print("   [SYNC] Updated default fight_detection_final_BiGRU_gpu.pt with Flagship v2.0 weights")
    
    # 2. Convert Model 2: BEST_NOW2 (BiGRU v1.0 High-Precision)
    v1_keras = os.path.join(ai_models_dir, "fight_detection_final_BiGRU_BEST_NOW2.keras")
    v1_pt = os.path.join(ai_models_dir, "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt")
    convert_keras_to_pytorch(v1_keras, v1_pt)
    shutil.copy(v1_pt, os.path.join(backend_models_dir, "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt"))
    
    print("\n[SYNC] Both models successfully converted to PyTorch GPU (.pt) format and synced!")

if __name__ == "__main__":
    main()
